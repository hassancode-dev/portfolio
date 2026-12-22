import { BoxGeometry, Color, CylinderGeometry, Fog, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Scene, SpotLight, Vector3 } from "three";
import { mineral } from "../materials";
import { grade, type Frame, type RoomFactory } from "../types";
import { damp, fbm3, frameSubject, noise3, rng, smooth } from "../util";

const N = 29;
const MID = (N - 1) / 2;
const UNIT = 0.5;

type Plan = (x: number, z: number, r: number, a: number, t: number) => [height: number, dark: number];

/** Four gameplay ideas as four worlds built from the same blocks. */
const plans: Plan[] = [
  // Progression: a spiral stair around a tower
  (x, z, r, a) => {
    if (r < 2.3) return [13, 1];
    const turn = (a / (Math.PI * 2) + 1) % 1;
    if (r < 5.4) return [6 + Math.floor(turn * 6.99), 0];
    if (r < 9.4) return [1 + Math.floor(turn * 6.2), 0];
    return [r < 12.6 && (Math.round(x) + Math.round(z)) % 7 === 0 ? 2 : 1, r > 12.6 ? 1 : 0];
  },
  // Abilities: a shockwave leaving the player
  (_x, _z, r, _a, t) => {
    const p = ((t * 0.32) % 1) * 17;
    const wave = Math.exp(-Math.pow((r - p) / 1.25, 2)) * 4.6 * smooth(17, 9, p);
    const crater = -1.3 * Math.exp(-Math.pow((r - p + 3) / 2.2, 2)) * smooth(17, 9, p);
    return [Math.max(0.4, 2 + wave + crater + (r < 1.2 ? 5 : 0)), r < 1.2 ? 1 : 0];
  },
  // Combat: a bowl with four gates
  (x, z, r) => {
    const gate = Math.abs(x) < 1.6 || Math.abs(z) < 1.6;
    if (r < 5.6) return [1, r < 1.6 || (r > 4.6 && !gate) ? 1 : 0];
    if (gate) return [r > 11.4 ? 8.5 : 1, r > 11.4 ? 1 : 0];
    return [2 + Math.floor((r - 5.6) * 0.92), r > 12.4 ? 1 : 0];
  },
  // World: an island with ridges, water, and a tower
  (x, z, r) => {
    const land = smooth(13.2, 4.5, r + (noise3(x * 0.3 + 9, 1, z * 0.3) - 0.5) * 6);
    const h = Math.round(Math.pow(fbm3(x * 0.17 + 3.1, 0.4, z * 0.17 + 8.2, 4, 0.5), 1.7) * 27 * land);
    if (h < 1) return [0.45, 1];
    return [Math.min(14, h), 0];
  },
];

export const arena: RoomFactory = ({ baked, env, quality, state }) => {
  const scene = new Scene();
  scene.background = new Color(0x030303);
  scene.fog = new Fog(0x030303, 24, 62);
  scene.environment = env("white");
  scene.environmentIntensity = 0.075;
  const camera = new PerspectiveCamera(26, 1, 0.1, 80);

  const cells: { x: number; z: number; r: number; a: number; h: number; d: number; wait: number }[] = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = i - MID;
      const z = j - MID;
      const r = Math.hypot(x, z);
      if (r <= MID + 0.2) cells.push({ x, z, r, a: Math.atan2(z, x), h: 1, d: 0, wait: 0 });
    }

  const dark = new InstancedBufferAttribute(new Float32Array(cells.length), 1);
  const wood = mineral(baked, {
    tone: 0.62, contrast: [0.82, 1.08], grain: 0.25, pits: 0.05, rough: [0.6, 0.82], scale: 0.7, bump: 0.12, env: 1.2,
    vertexPars: "varying vec3 vLoc; varying float vDark, vTop; attribute float aDark; uniform float uDummy;",
    vertex: "vLoc = position; vDark = aDark; vTop = (instanceMatrix * vec4(position, 1.)).y;",
    uniforms: { uDummy: { value: 0 } },
    pars: "varying vec3 vLoc; varying float vDark, vTop;",
    surface: /* glsl */ `
      float level = vTop / ${UNIT.toFixed(2)};
      vec3 edge = abs(vLoc) * 2.;
      float seam = abs(mN.y) > .5 ? 0. : 1. - min(fract(level), 1. - fract(level)) * 2.;
      vec3 bev = smoothstep(vec3(.88), vec3(1.), edge) * (1. - abs(mN));
      bev.y = smoothstep(.88, 1., seam) * (1. - abs(mN.y));
      float grainy = texture2D(tMask, vec2((vMp.x + vMp.z) * 1.3, vMp.y * .12)).r;
      alb *= mix(.86, 1.06, grainy) * mix(.9, 1.06, fract(sin(floor(level + .001) * 12.7 + vMp.x * .0) * 437.5));
      alb *= 1. - max(max(bev.x, bev.y), bev.z) * .3;
      grad.x += sign(vLoc.x) * bev.x * .8; grad.z += sign(vLoc.z) * bev.z * .8;
      if (abs(mN.y) < .5) grad.y += (fract(level) > .5 ? 1. : -1.) * bev.y * .8;
      alb = mix(alb, .035, vDark); rgh = mix(rgh, .22, vDark);`,
  });
  const geometry = new BoxGeometry(1, 1, 1);
  geometry.setAttribute("aDark", dark);
  const blocks = new InstancedMesh(geometry, wood, cells.length);
  blocks.castShadow = blocks.receiveShadow = true;
  blocks.frustumCulled = false;
  scene.add(blocks);

  const base = new Mesh(new CylinderGeometry(7.75, 7.75, 0.5, 96), mineral(baked, { tone: 0.03, contrast: [0.7, 1.3], rough: [0.25, 0.4], scale: 0.4, bump: 0.08, world: true }));
  base.position.y = -0.26;
  base.receiveShadow = base.castShadow = true;
  scene.add(base);
  const floor = new Mesh(new PlaneGeometry(260, 260), mineral(baked, { tone: 0.06, contrast: [0.6, 1.2], rough: [0.6, 0.9], scale: 0.12, bump: 0.2, world: true }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.2;
  floor.receiveShadow = true;
  scene.add(floor);

  const spot = new SpotLight(0xffffff, 900, 0, 0.44, 0.7, 2);
  spot.position.set(-8.5, 15, 7);
  spot.target.position.set(0.4, 0.4, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(quality.shadow, quality.shadow);
  spot.shadow.camera.near = 6;
  spot.shadow.camera.far = 34;
  spot.shadow.radius = -2.4;
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  scene.add(spot, spot.target);

  const random = rng(4);
  const jitter = cells.map(() => random());
  const m = new Matrix4();
  const target = new Vector3(0, 1.5, 0);
  let layout = -1;
  let since = 99;
  let orbit = 0.7;

  return {
    scene,
    camera,
    grade: grade({ exposure: 1.05, white: 4.5, vignette: 0.35, grain: 0.05, bloom: 0.12, threshold: 1.4, ao: 0.95, aoRadius: 0.85 }),
    update(f: Frame) {
      const next = state.layout ?? 0;
      if (next !== layout) {
        layout = next;
        since = 0;
      }
      since += f.dt;
      const plan = plans[layout];
      const calm = f.still ? 1.1 : f.t;
      cells.forEach((c, i) => {
        const [h, d] = plan(c.x, c.z, c.r, c.a, calm);
        const ready = since > c.r * 0.045 + jitter[i] * 0.12;
        if (ready) {
          c.h = f.still ? h : damp(c.h, h, layout === 1 && since > 1.4 ? 14 : 5, f.dt);
          c.d = f.still ? d : damp(c.d, d, 6, f.dt);
        }
        const tall = c.h * UNIT;
        blocks.setMatrixAt(i, m.makeScale(UNIT * 0.985, tall, UNIT * 0.985).setPosition(c.x * UNIT, tall / 2, c.z * UNIT));
        dark.setX(i, c.d);
      });
      blocks.instanceMatrix.needsUpdate = true;
      dark.needsUpdate = true;

      if (!f.still) orbit += f.dt * 0.05;
      const a = orbit + f.px * 0.55 + f.pin * 0.5;
      const dist = 26;
      const pitch = 0.5 - f.py * 0.12 - f.pin * 0.08;
      camera.position.set(Math.sin(a) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, Math.cos(a) * Math.cos(pitch) * dist);
      camera.lookAt(target);
      frameSubject(camera, f, { w: 14.6, h: 10.2, dist });
      // Keep the key light on the viewer's left so the blocks always read.
      spot.position.set(Math.sin(a - 0.95) * 11.5, 14.5, Math.cos(a - 0.95) * 11.5);
    },
  };
};

import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  FogExp2,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { LETS_TALK, WORDMARK, type Layout } from "../../lib/slabs";
import { mineral, seeded } from "../materials";
import { Mirror, MIRROR_PARS } from "../mirror";
import { grade, type Ctx, type Frame, type RoomFactory } from "../types";
import { clamp, damp, easeInOut, frameSubject, lerp, rng, smooth } from "../util";

/** The one spot in the hall where the slabs line up into a word. */
const EYE = new Vector3(0, 1.65, 12);
const UNIT = 0.36;
const BASE = 2.35;
const ROOF = 13;
const DOOR_Z = -46;
const SUN = new Vector3(-0.17, 0.83, 0.5).normalize();
const OPENING = { x0: -12.9, x1: 9.4, z0: -7, z1: 13 };

const PANELS = /* glsl */ `
float boardJoint(vec2 p, vec2 size, float width) {
  vec2 q = abs(fract(p / size) - .5) * size, e = size * .5 - q, fw = fwidth(p) + 1e-4;
  vec2 l = 1. - smoothstep(vec2(width), vec2(width) + fw, e);
  l *= clamp(width * 2.5 / fw, 0., 1.);
  return max(l.x, l.y);
}
float tieHole(vec2 p, vec2 size) {
  vec2 c = (fract(p / size) - .5) * size, q = abs(c) - size * .3;
  float fw = length(fwidth(p));
  return (1. - smoothstep(.022, .022 + fw, length(q))) * clamp(.05 / fw, 0., 1.);
}
float cellHash(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
`;

interface Hanging {
  group: Group;
  update(t: number, scatter: number): void;
}

/**
 * Hangs a word in the air. Every slab slides along its own sight line from the
 * eye point, growing with distance, so from that point the silhouette is exact
 * and from anywhere else it is a field of stones.
 */
function hang(word: Layout, material: MeshStandardMaterial, near: number, far: number, seed: number): Hanging {
  const group = new Group();
  const random = rng(seed);
  const wireMaterial = new MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.4, metalness: 0.8 });
  const wires = new InstancedMesh(new CylinderGeometry(1, 1, 1, 5, 1, true), wireMaterial, word.slabs.length * 2);
  wires.frustumCulled = false;
  group.add(wires);

  const slabs = word.slabs.map((s, i) => {
    const k = near + (far - near) * ((i * 0.618034 + 0.27) % 1);
    const depth = (0.22 + random() * 0.24) * k;
    const geometry = seeded(new RoundedBoxGeometry(s.w * UNIT * k, s.h * UNIT * k, depth, 1, 0.016 * k), random);
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return {
      s, k, depth, mesh,
      phase: random() * 6.28,
      spin: (random() - 0.5) * 3.4,
      lift: 0.5 + random() * 2.2,
      push: 0.25 + random() * 0.6,
    };
  });

  const m = new Matrix4();
  const q = new Quaternion();
  const pos = new Vector3();
  const scale = new Vector3();
  return {
    group,
    update(t, scatter) {
      slabs.forEach(({ s, k, depth, mesh, phase, spin, lift, push }, i) => {
        const e = scatter * scatter;
        const kk = k * (1 + push * e * 0.5);
        const x = (s.x - word.w / 2) * UNIT;
        const y = BASE + s.y * UNIT;
        mesh.position.set(
          EYE.x + (x - EYE.x) * kk,
          EYE.y + (y - EYE.y) * kk + lift * e,
          EYE.z * (1 - kk) - depth / 2,
        );
        mesh.rotation.set(0, Math.sin(t * 0.32 + phase) * 0.007 + spin * e, s.r);
        const top = mesh.position.y + (Math.cos(s.r) * s.h * UNIT * k) / 2;
        const len = Math.max(0.1, ROOF - top);
        for (const side of [-1, 1]) {
          const off = s.r === 0 ? side * s.w * UNIT * k * 0.32 : side * 0.1 + Math.sin(-s.r) * s.h * UNIT * k * 0.42;
          pos.set(mesh.position.x + off * Math.cos(mesh.rotation.y), top + len / 2 - 0.03, mesh.position.z - off * Math.sin(mesh.rotation.y));
          scale.set(0.0065 * Math.sqrt(k), len, 0.0065 * Math.sqrt(k));
          wires.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m.compose(pos, q, scale));
        }
      });
      wires.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A person by the door, for scale. */
function figure() {
  const half: [number, number][] = [
    [0, 1.78], [0.045, 1.775], [0.08, 1.745], [0.092, 1.7], [0.088, 1.65], [0.068, 1.6], [0.055, 1.575], [0.058, 1.535],
    [0.12, 1.505], [0.2, 1.47], [0.24, 1.42], [0.258, 1.3], [0.272, 1.12], [0.262, 0.98], [0.24, 0.9], [0.222, 0.86],
    [0.228, 0.7], [0.24, 0.55], [0.13, 0.52], [0.122, 0.34], [0.108, 0.16], [0.1, 0.06], [0.135, 0.015], [0.13, 0], [0.03, 0], [0.035, 0.12], [0.03, 0.4], [0.012, 0.51],
  ];
  const shape = new Shape();
  half.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  [...half].reverse().forEach(([x, y]) => shape.lineTo(-x * (y < 0.5 ? 1.18 : 1) - (y < 0.5 ? 0.012 : 0), y));
  return new Mesh(new ShapeGeometry(shape), new MeshBasicMaterial({ color: 0x010101 }));
}

export const hall: RoomFactory = ({ baked, env, quality, state }: Ctx) => {
  const scene = new Scene();
  scene.background = new Color(0x010101);
  scene.fog = new FogExp2(0x060606, 0.013);
  scene.environment = env("hall");
  scene.environmentIntensity = 0.42;
  const camera = new PerspectiveCamera(35, 1, 0.08, 140);

  // --- stone --------------------------------------------------------------
  const flat = { value: 0 };
  const stone = mineral(baked, {
    tone: 0.68, contrast: [0.78, 1.06], grain: 0.3, pits: 0.45, rough: [0.55, 0.9], scale: 0.42, bump: 0.42, seeded: true,
    uniforms: { uFlat: flat },
    pars: "uniform float uFlat;",
    surface: /* glsl */ `
      float bed = texture2D(tMask, vec2((vMp.x + vMp.z) * .05, vMp.y * .8)).r;
      float hole = texture2D(tMask, vec2((vMp.x + vMp.z) * .5, vMp.y * 1.5)).b;
      alb *= mix(.8, 1.06, bed) * (1. - hole * .4);`,
    finish: "gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(3.4), uFlat);",
  });
  const name = hang(WORDMARK, stone, 0.62, 1.7, 11);
  const talk = hang(LETS_TALK, stone, 0.66, 1.42, 5);
  scene.add(name.group, talk.group);

  // --- architecture -------------------------------------------------------
  const concrete = mineral(baked, {
    tone: 0.26, contrast: [0.62, 1.12], grain: 0.25, pits: 0.5, rough: [0.7, 0.95], scale: 0.16, bump: 0.3, world: true,
    pars: PANELS,
    surface: /* glsl */ `
      vec2 bp = abs(mN.x) > .5 ? vMp.zy : abs(mN.y) > .5 ? vMp.xz : vMp.xy;
      vec2 size = vec2(2.4, 1.2);
      float joint = boardJoint(bp, size, .012), tie = tieHole(bp, size);
      alb *= mix(.86, 1.08, cellHash(bp / size)) * (1. - joint * .65) * (1. - tie * .7);
      alb *= mix(.72, 1., smoothstep(0., 3.2, vMp.y + mk.r * 1.6));`,
  });
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, cast = false) => {
    const m = new Mesh(new BoxGeometry(w, h, d), concrete);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const doorW = 2.9;
  const doorH = 3.7;
  add(0.8, ROOF, 64, -13.4, ROOF / 2, -15);
  add(0.8, ROOF, 64, 13.4, ROOF / 2, -15);
  add(13 - doorW / 2, ROOF, 1.2, -(13 + doorW / 2) / 2, ROOF / 2, DOOR_Z - 0.6);
  add(13 - doorW / 2, ROOF, 1.2, (13 + doorW / 2) / 2, ROOF / 2, DOOR_Z - 0.6);
  add(doorW, ROOF - doorH, 1.2, 0, (ROOF + doorH) / 2, DOOR_Z - 0.6);
  // roof around the opening
  const o = OPENING;
  add(27, 0.5, o.z0 + 47, 0, ROOF + 0.25, (o.z0 - 47) / 2, true);
  add(27, 0.5, 5, 0, ROOF + 0.25, o.z1 + 2.5, true);
  add(o.x0 + 13.5, 0.5, o.z1 - o.z0, (o.x0 - 13.5) / 2, ROOF + 0.25, (o.z0 + o.z1) / 2, true);
  add(13.5 - o.x1, 0.5, o.z1 - o.z0, (o.x1 + 13.5) / 2, ROOF + 0.25, (o.z0 + o.z1) / 2, true);
  add(0.4, 1.6, o.z1 - o.z0, o.x1, ROOF - 0.4, (o.z0 + o.z1) / 2, true);
  add(26, 1.6, 0.4, 0, ROOF - 0.4, o.z0, true);

  const bays = 6;
  const fins = new InstancedMesh(new BoxGeometry(1, 1, 1), concrete, bays * 3);
  const m4 = new Matrix4();
  for (let i = 0; i < bays; i++) {
    const z = DOOR_Z + 3 + i * 5.6;
    fins.setMatrixAt(i * 3, m4.makeScale(1.5, ROOF, 0.6).setPosition(-12.3, ROOF / 2, z));
    fins.setMatrixAt(i * 3 + 1, m4.makeScale(1.5, ROOF, 0.6).setPosition(12.3, ROOF / 2, z));
    fins.setMatrixAt(i * 3 + 2, m4.makeScale(26, 1.3, 0.6).setPosition(0, ROOF - 0.6, z));
  }
  fins.receiveShadow = true;
  scene.add(fins);

  const sky = new Mesh(new PlaneGeometry(30, 26), new MeshBasicMaterial({ color: new Color().setScalar(2.4), fog: false }));
  sky.rotation.x = Math.PI / 2;
  sky.position.set(-2, ROOF + 5, 3);
  scene.add(sky);

  // --- floor --------------------------------------------------------------
  const mirror = new Mirror(0, 0.5);
  const res = { value: [1, 1] };
  const gloss = { value: [1, 0, 0, 0] };
  const floorMaterial = mineral(baked, {
    tone: 0.032, contrast: [0.45, 1.35], grain: 0.4, pits: 0.2, rough: [0.45, 0.8], scale: 0.21, bump: 0.16, world: true, env: 0.3,
    uniforms: { tMirror: { value: mirror.target.texture }, uRes: res, uGloss: gloss },
    pars: MIRROR_PARS + PANELS,
    surface: /* glsl */ `
      float seam = boardJoint(vMp.xz + vec2(1.5, 0.), vec2(3., 3.), .006);
      alb *= 1. - seam * .5;`,
    finish: /* glsl */ `
      float pool = smoothstep(.42, .62, texture2D(tMask, vMp.xz * .038 + .31).r * .75 + mk.r * .25);
      float ndv = clamp(dot(vMm * vec3(0., 1., 0.), normalize(vViewPosition)), 0., 1.);
      float fres = .03 + .75 * pow(1. - ndv, 4.);
      float far = length(vViewPosition);
      vec2 wob = grad.xz * mix(.045, .006, pool);
      vec3 ref = mirrored(wob, mix(2.6, .6, pool), mix(.05, .008, pool) * (1. - seam));
      gl_FragColor.rgb += min(ref, vec3(5.)) * fres * mix(.3, .9, pool) * mix(.35, 1., smoothstep(4., 15., far)) * uGloss.x;`,
  });
  const floor = new Mesh(new PlaneGeometry(27, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -15);
  floor.receiveShadow = true;
  scene.add(floor);

  // --- light --------------------------------------------------------------
  const sun = new DirectionalLight(0xffffff, 1);
  sun.target.position.set(0, 3, -2);
  sun.position.copy(sun.target.position).addScaledVector(SUN, 34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadow, quality.shadow);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 62 });
  sun.shadow.radius = 0.045;
  sun.shadow.intensity = 0.999; // enclosed: dark outside the shadow camera
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const doorLight = new PointLight(0xffffff, 0, 60, 1.7);
  doorLight.position.set(0, 2.6, DOOR_Z + 1.2);
  scene.add(doorLight);
  const door = new Mesh(new PlaneGeometry(doorW, doorH), new MeshBasicMaterial({ fog: false }));
  door.position.set(0, doorH / 2, DOOR_Z - 1);
  scene.add(door);
  const halo = new Mesh(
    new PlaneGeometry(34, 26),
    new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uV: { value: 0 } },
      vertexShader: "varying vec2 v; void main() { v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 v; uniform float uV; void main() { float d = length(v * vec2(1., 1.15)); gl_FragColor = vec4(vec3(pow(max(0., 1. - d), 3.2) * uV), 1.); }",
    }),
  );
  halo.position.set(0, 2.6, DOOR_Z + 5);
  scene.add(halo);

  const person = figure();
  person.position.set(-0.75, 0, DOOR_Z + 9);
  scene.add(person);

  // --- dust ---------------------------------------------------------------
  const count = Math.round(520 * quality.density);
  const random = rng(77);
  const dust = new BufferGeometry();
  const at = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) at.set([lerp(-9, 9, random()), lerp(0.2, 10, random()), lerp(-9, 10, random()), random()], i * 4);
  dust.setAttribute("position", new Float32BufferAttribute(new Float32Array(count * 3), 3));
  dust.setAttribute("aAt", new Float32BufferAttribute(at, 4));
  const dustMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uT: { value: 0 }, uH: { value: 1 }, uV: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 aAt; uniform float uT, uH; varying float vA;
      void main() {
        vec3 p = aAt.xyz; float s = aAt.w * 6.28;
        p += vec3(sin(uT * .11 + s) * .7, sin(uT * .07 + s * 3.) * .5 - mod(uT * .02 * aAt.w, 1.), cos(uT * .09 + s * 2.) * .7);
        vec2 q = p.xz + vec2(${(SUN.x / SUN.y).toFixed(4)}, ${(SUN.z / SUN.y).toFixed(4)}) * (${ROOF.toFixed(1)} - p.y);
        float lit = smoothstep(${o.x0.toFixed(1)}, ${(o.x0 + 1.5).toFixed(1)}, q.x) * smoothstep(${o.x1.toFixed(1)}, ${(o.x1 - 1.5).toFixed(1)}, q.x)
          * smoothstep(${o.z0.toFixed(1)}, ${(o.z0 + 1.5).toFixed(1)}, q.y) * smoothstep(${o.z1.toFixed(1)}, ${(o.z1 - 1.5).toFixed(1)}, q.y);
        vec4 mv = viewMatrix * vec4(p, 1.);
        vA = lit * smoothstep(.6, 2., -mv.z) * (.35 + .65 * aAt.w);
        gl_PointSize = clamp(uH * .009 * (.5 + aAt.w) / -mv.z, 1., 7.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; uniform float uV;
      void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(smoothstep(.5, .05, d) * vA * .55 * uV), 1.); }`,
  });
  const motes = new Points(dust, dustMaterial);
  motes.frustumCulled = false;
  scene.add(motes);

  // --- direction ----------------------------------------------------------
  const g = grade({ exposure: 1.06, white: 5, vignette: 0.42, grain: 0.055, bloom: 0.32, threshold: 0.95, ao: 0.85, aoRadius: 1.1, beams: 0.0055 });
  let intro = 1;
  let scatter = 1;

  return {
    scene,
    camera,
    grade: g,
    beam: { light: sun, min: new Vector3(-13, 0, -12), max: new Vector3(13, ROOF, 12) },
    update(f: Frame) {
      if (state.intro) {
        state.intro = false;
        intro = f.still ? 1 : 0;
      }
      intro = Math.min(1, intro + f.dt / 5.2);
      const isName = f.view !== "talk";
      name.group.visible = isName;
      talk.group.visible = !isName;

      // The logo starts flat and white; daylight turns it to stone.
      const dawn = isName ? smooth(0.04, 0.4, intro) : 1;
      flat.value = isName ? 1 - smooth(0.03, 0.3, intro) : 0;
      const travel = isName ? f.pin : 0;
      const go = travel * travel * (3 - 2 * travel) * 0.55 + travel * travel * 0.45;

      if (isName) {
        name.update(f.t, 0);
      } else {
        scatter = f.still ? 0 : damp(scatter, 1 - smooth(0.25, 0.92, f.enter), 5, f.dt);
        talk.update(f.t, scatter);
      }

      const swing = isName ? Math.sin(Math.PI * easeInOut(clamp((intro - 0.12) / 0.88))) : 0;
      const free = isName ? intro * (1 - smooth(0, 0.25, travel)) : 0;
      const drift = f.still ? 0 : 1;
      const dx = -4.4 * swing + free * (f.px * 1.7 + Math.sin(f.t * 0.24) * 0.26 * drift) + (isName ? 0 : scatter * 2.4);
      const dy = 0.85 * swing + free * (-f.py * 0.42 + Math.sin(f.t * 0.19 + 1) * 0.07 * drift);
      const z = lerp(EYE.z - 1.6 * swing, DOOR_Z + 0.9, go);
      camera.position.set(EYE.x + dx, EYE.y + dy - 0.18 * smooth(0, 0.3, travel) + 0.25 * smooth(0.5, 1, travel), z);
      camera.rotation.set(0, Math.atan2(dx, EYE.z + 1.5) * (1 - travel), 0);

      const word = isName ? WORDMARK : LETS_TALK;
      const w = word.w * UNIT;
      const h = word.h * UNIT;
      frameSubject(camera, f, { w, h, dist: EYE.z, sy: BASE + h / 2 - EYE.y, relax: smooth(0.05, 0.75, go) });

      sun.intensity = Math.PI * 1.75 * dawn;
      scene.environmentIntensity = 0.42 * dawn;
      const near = smooth(0.35, 1, go);
      const day = dawn * lerp(5, 30, near);
      (door.material as MeshBasicMaterial).color.setScalar(day);
      doorLight.intensity = 60 * dawn;
      (halo.material as ShaderMaterial).uniforms.uV.value = 0.16 * dawn * (1 - near);
      (sky.material as MeshBasicMaterial).color.setScalar(2.4 * dawn);
      person.visible = go < 0.62;
      person.position.x = -0.75 - smooth(0.25, 0.6, go) * 2.6;
      dustMaterial.uniforms.uT.value = f.t;
      dustMaterial.uniforms.uH.value = f.rh / (2 * Math.tan((camera.fov * Math.PI) / 360));
      dustMaterial.uniforms.uV.value = dawn;
      g.beams = 0.0055 * dawn;
      g.bloom = lerp(0.32, 1.4, near);
      g.exposure = lerp(1.06, 2.4, smooth(0.75, 1, go));
      g.vignette = lerp(0.42, 0, near);
      res.value = [f.rw, f.rh];
      gloss.value[0] = dawn;
    },
    before(renderer, f) {
      mirror.render(renderer, scene, camera, f.rw, f.rh, [floor, motes]);
    },
  };
};

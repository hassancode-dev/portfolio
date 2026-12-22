import { BoxGeometry, Color, CylinderGeometry, DirectionalLight, Euler, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, TorusGeometry, Vector2, Vector3 } from "three";
import { mineral } from "../materials";
import { boulder, shard, type Cut } from "../rocks";
import { grade, type Frame, type RoomFactory } from "../types";
import { damp, frameSubject, lerp, rng } from "../util";

const R = 0.5;
const LEN = 2.5;
const PITCH = 3.05;
const Y = 0.78;

/** Solid stone: the veins run through the piece, so broken faces line up. */
const SOLID = /* glsl */ `
float n3h(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(n3h(i), n3h(i + vec3(1., 0., 0.)), f.x), mix(n3h(i + vec3(0., 1., 0.)), n3h(i + vec3(1., 1., 0.)), f.x), f.y),
    mix(mix(n3h(i + vec3(0., 0., 1.)), n3h(i + vec3(1., 0., 1.)), f.x), mix(n3h(i + vec3(0., 1., 1.)), n3h(i + 1.), f.x), f.y), f.z);
}
float f3(vec3 p) { return n3(p) * .53 + n3(p * 2.1 + 7.) * .27 + n3(p * 4.3 + 3.) * .13 + n3(p * 8.7) * .07; }
float veins(vec3 p) {
  vec3 w = p + (vec3(f3(p * .8), f3(p * .8 + 11.), f3(p * .8 + 23.)) - .5) * 1.9;
  float a = abs(f3(w * 1.15) - .5), b = abs(f3(w * 2.3 + 40.) - .5);
  return clamp(smoothstep(.034, .004, a) + smoothstep(.016, .002, b) * .6, 0., 1.);
}`;

/** The Evolution Lab: a project drilled out as a core sample, rubble to polish. */
export const core: RoomFactory = ({ baked, env, quality, state }) => {
  const scene = new Scene();
  scene.background = new Color().setScalar(1.3);
  scene.environment = env("white");
  scene.environmentIntensity = 0.3;
  const camera = new PerspectiveCamera(28, 1, 0.1, 70);
  const random = rng(31);
  const start = (i: number) => i * PITCH - LEN / 2;

  const rock = (tone: number, bump: number, veinTone: number) =>
    mineral(baked, {
      tone, contrast: [0.7, 1.3], grain: 0.5, pits: 0.35, rough: [0.62, 0.92], scale: 0.75, bump, rock: 1, env: 1,
      pars: SOLID,
      surface: `alb = mix(alb * mix(.75, 1.25, f3(vMp * 1.4)), ${veinTone.toFixed(2)}, veins(vMp * 1.1) * .8);`,
    });
  const put = <T extends Mesh>(mesh: T) => {
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  // 1. Early experiments: loose rubble
  const loose = rock(0.17, 0.75, 2.6);
  const variants = [0, 1, 2].map((i) => boulder(i + 1, quality.density < 1 ? 4 : 6, [1, 0.82, 0.9], 0.3, 9));
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const p = new Vector3();
  const s = new Vector3();
  variants.forEach((g, v) => {
    const n = 46;
    const heap = new InstancedMesh(g, loose, n);
    for (let i = 0; i < n; i++) {
      const u = random();
      const size = i < 7 ? 0.2 + random() * 0.09 : 0.05 + Math.pow(random(), 2.2) * 0.13;
      const spill = i % 5 === 0 ? 1.35 : 0.72;
      const z = (random() + random() - 1) * spill;
      const top = Math.max(0, 0.62 - Math.abs(z) * 0.95) * Math.sin(Math.min(1, u * 5) * Math.min(1, (1 - u) * 5) * 1.57);
      p.set(start(0) + u * LEN * 1.02, size * 0.72 + random() * top * 0.9, z);
      e.set(random() * 6.3, random() * 6.3, random() * 6.3);
      heap.setMatrixAt(i, m.compose(p, q.setFromEuler(e), s.setScalar(size)));
    }
    heap.castShadow = heap.receiveShadow = true;
    heap.frustumCulled = false;
    heap.userData.v = v;
    scene.add(heap);
  });

  const cuts = (from: number, stops: number[], tilt: number): Cut[] =>
    stops.map((u, i) => ({ x: from + u * LEN, ty: i % (stops.length - 1) ? (random() - 0.5) * tilt : (random() - 0.5) * 0.12, tz: i % (stops.length - 1) ? (random() - 0.5) * tilt : 0, seed: random() * 90 }));

  // 2. Failed prototypes: snapped, pieces kept
  const broken = rock(0.2, 0.55, 3.2);
  const c2 = cuts(start(1), [0, 0.2, 0.41, 0.58, 0.8, 1], 1.5);
  const falls: [number, number, number, number, number, number][] = [
    [-0.05, 0, 0, 0, 0, 0], [0.02, -0.02, 0.07, 0.35, 0.06, -0.09], [0.05, -0.2, 0.42, 1.1, 0.42, 0.18], [0.06, 0.02, -0.04, -0.3, -0.1, 0.1], [0.13, -0.05, 0.1, 0.5, -0.14, -0.12],
  ];
  falls.forEach(([x, y, z, rx, ry, rz], i) => {
    const mid = (c2[i].x + c2[i + 1].x) / 2;
    const g = shard(c2[i], c2[i + 1], R, 0.11).translate(-mid, 0, 0);
    const mesh = put(new Mesh(g, broken));
    mesh.position.set(mid + x, Y - 0.28 + y, z);
    mesh.rotation.set(rx, ry, rz);
  });

  // 3. Technical challenges: cracked, clamped, holding
  const held = rock(0.24, 0.35, 3);
  const c3 = cuts(start(2), [0, 0.27, 0.52, 0.76, 1], 1.7);
  for (let i = 0; i < 4; i++) put(new Mesh(shard(c3[i], c3[i + 1], R, 0.05), held)).position.set((i - 1.5) * 0.022, Y, 0);
  const steel = new MeshStandardMaterial({ color: new Color().setScalar(0.62), metalness: 1, roughness: 0.27, envMapIntensity: 1.5 });
  const black = new MeshStandardMaterial({ color: new Color().setScalar(0.02), metalness: 0.3, roughness: 0.42, envMapIntensity: 1.6 });
  for (const u of [0.13, 0.4, 0.64, 0.88]) {
    const x = start(2) + u * LEN;
    const band = put(new Mesh(new CylinderGeometry(R + 0.022, R + 0.022, 0.1, 72, 1, true).rotateZ(Math.PI / 2), steel));
    band.position.set(x, Y, 0);
    for (const side of [-1, 1]) {
      const rim = put(new Mesh(new TorusGeometry(R + 0.02, 0.008, 8, 72).rotateY(Math.PI / 2), steel));
      rim.position.set(x + side * 0.05, Y, 0);
    }
    const lug = put(new Mesh(new BoxGeometry(0.13, 0.13, 0.15), black));
    lug.position.set(x, Y + R * 0.8, R * 0.72);
    lug.rotation.x = 0.72;
    const bolt = put(new Mesh(new CylinderGeometry(0.024, 0.024, 0.3, 12), steel));
    bolt.position.set(x, Y + R * 0.86, R * 0.78);
    bolt.rotation.x = 0.72 + Math.PI / 2;
  }

  // 4. Improvements: slices, each cleaner than the last
  const slices = 21;
  for (let i = 0; i < slices; i++) {
    const u = i / (slices - 1);
    const w = LEN / slices;
    const x = start(3) + w * (i + 0.5);
    const rough = 0.075 * Math.pow(1 - u, 1.6) + 0.002;
    const g = shard({ x: x - w * 0.37, ty: 0, tz: 0, seed: i * 3.1 }, { x: x + w * 0.37, ty: 0, tz: 0, seed: i * 5.7 }, R * lerp(0.985, 1, u), rough, 56, 3);
    const material = i < 7 ? held : i < 14 ? smoother[0] ?? (smoother[0] = rock(0.2, 0.16, 3.2)) : smoother[1] ?? (smoother[1] = rock(0.13, 0.05, 4));
    put(new Mesh(g, material)).position.y = Y;
  }

  // 5. Final result: one polished piece
  const h = LEN / 2;
  const c = 0.03;
  const lathe = new LatheGeometry([[0.0001, -h], [R - c, -h], [R - c * 0.3, -h + c * 0.3], [R, -h + c], [R, h - c], [R - c * 0.3, h - c * 0.3], [R - c, h], [0.0001, h]].map(([x, y]) => new Vector2(x, y)), 120).rotateZ(Math.PI / 2);
  const polished = mineral(baked, {
    tone: 0.02, contrast: [0.6, 1.4], grain: 0.1, pits: 0, rough: [0.045, 0.07], scale: 0.4, bump: 0, env: 2.1,
    pars: SOLID,
    surface: "float vv = veins(vMp * .95 + 5.); alb = mix(alb, 34., vv * .85); grad = vec3(0.);",
  });
  put(new Mesh(lathe, polished)).position.set(4 * PITCH, Y, 0);

  // Cradles and table
  for (let i = 1; i < 5; i++)
    for (const u of [0.2, 0.8]) {
      const x = start(i) + u * LEN;
      const y = i === 1 ? 0.03 : 0.14;
      put(new Mesh(new BoxGeometry(0.12, y * 2, 1.05), black)).position.set(x, y, 0);
      if (i > 1) for (const side of [-1, 1]) {
        const arm = put(new Mesh(new BoxGeometry(0.12, 0.44, 0.09), black));
        arm.position.set(x, 0.42, side * 0.42);
        arm.rotation.x = side * 0.42;
      }
    }
  const table = new Mesh(new PlaneGeometry(80, 40), mineral(baked, { tone: 0.8, contrast: [0.95, 1.03], grain: 0.08, pits: 0.05, rough: [0.8, 0.95], scale: 0.12, bump: 0.08, world: true }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  const sun = new DirectionalLight(0xffffff, Math.PI * 1.45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadow, quality.shadow);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 1, far: 20 });
  sun.shadow.radius = 0.16;
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.012;
  scene.add(sun, sun.target);

  let at = 0;
  return {
    scene,
    camera,
    grade: grade({ exposure: 1, white: 1.2, vignette: 0, grain: 0.04, bloom: 0, ao: 0.95, aoRadius: 0.4 }),
    update(f: Frame) {
      const want = state.value ?? 0;
      at = f.still ? want : damp(at, want, 5, f.dt);
      const x = at * PITCH;
      const dist = 7;
      const yaw = -0.2 + f.px * -0.12;
      camera.position.set(x + Math.sin(yaw) * dist, 1.72 - f.py * 0.2, Math.cos(yaw) * dist);
      camera.rotation.set(0, yaw, 0);
      frameSubject(camera, f, { w: 4.5, h: 1.9, dist, sy: 0.7 - 1.72 });
      sun.target.position.set(x + 0.4, 0.4, 0);
      sun.position.set(x - 3.6, 8.2, 3.4);
    },
  };
};

const smoother: ReturnType<typeof mineral>[] = [];

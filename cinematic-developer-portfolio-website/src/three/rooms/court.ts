import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Path, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, Shape, SphereGeometry, Vector3 } from "three";
import { mineral } from "../materials";
import { glossFloor, Mirror } from "../mirror";
import { grade, type Frame, type RoomFactory } from "../types";
import { damp, frameSubject, lerp, rng } from "../util";

function arch(x: number, w: number, h: number, y = 0) {
  const p = new Path();
  p.moveTo(x - w / 2, y);
  p.lineTo(x - w / 2, y + h - w / 2);
  p.absarc(x, y + h - w / 2, w / 2, Math.PI, 0, true);
  p.lineTo(x + w / 2, y);
  p.closePath();
  return p;
}

function pierced(x0: number, x1: number, y0: number, y1: number, depth: number, holes: Path[]) {
  const s = new Shape();
  s.moveTo(x0, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.closePath();
  s.holes.push(...holes);
  return new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 40 });
}

/** The portfolio project: a plaster courtyard where the visitor moves the sun. */
export const court: RoomFactory = ({ baked, env, quality }) => {
  const scene = new Scene();
  scene.background = new Color(0x060606);
  scene.environment = env("white");
  scene.environmentIntensity = 0.13;
  const camera = new PerspectiveCamera(30, 1, 0.1, 90);

  const plaster = mineral(baked, {
    tone: 0.84, contrast: [0.9, 1.04], grain: 0.1, pits: 0.06, rough: [0.85, 1], scale: 0.17, bump: 0.13, world: true, env: 1,
    surface: "alb *= mix(.9, 1., smoothstep(0., .9, vMp.y + mk.r * .5));",
  });
  const add = (g: BufferGeometry, x = 0, y = 0, z = 0) => {
    const m = new Mesh(g, plaster);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  // Long wall with an upper doorway
  add(pierced(-26, 26, 0, 7.4, 0.7, [arch(7.1, 1.5, 2.6, 4.2), arch(10.4, 1.5, 2.6, 4.2)]), 0, 0, -4);
  // Tower and rooms behind
  add(new BoxGeometry(4.6, 12, 4), 5.4, 6, -9);
  add(new BoxGeometry(9, 9.2, 3), 13.6, 4.6, -8.2);
  add(pierced(-30, 30, 0, 12, 0.6, []), 0, 0, -13).visible = false;
  // Stair climbing to the terrace
  const steps = 15;
  const rise = 4.2 / steps;
  const run = 0.4;
  const x0 = -2.2;
  for (let i = 0; i < steps; i++) {
    const h = rise * (i + 1);
    add(new BoxGeometry(run, h, 2.1), x0 + run * (i + 0.5), h / 2, -2.95);
  }
  // Terrace on arches
  const tx = x0 + run * steps;
  add(pierced(tx, 14, 0, 4.2, 0.5, [arch(tx + 1.5, 1.9, 3.3), arch(tx + 4.1, 1.9, 3.3), arch(tx + 6.7, 1.9, 3.3)]), 0, 0, -2.4);
  add(new BoxGeometry(14 - tx, 0.35, 1.7), (tx + 14) / 2, 4.02, -3.2);
  // Low wall in the foreground
  add(new BoxGeometry(5.4, 0.75, 0.5), 9.6, 0.375, 0.6);

  const ball = new Mesh(new SphereGeometry(0.72, 64, 48), mineral(baked, { tone: 0.012, contrast: [0.6, 1.8], rough: [0.07, 0.16], scale: 0.3, bump: 0.02, env: 5 }));
  ball.position.set(-0.7, 0.72, 0.1);
  ball.castShadow = ball.receiveShadow = true;
  scene.add(ball);

  const mirror = new Mirror(0, 0.5);
  const gloss = glossFloor(baked, mirror, { tone: 0.7, strength: 0.5, wobble: 0.012, blur: 0.6, stretch: 0.004, fresnel: [0.02, 0.9, 3], bright: true });
  const floor = new Mesh(new PlaneGeometry(70, 60), gloss.material);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // An olive tree just out of frame: mostly there for its shadow
  const leaf = new BufferGeometry();
  leaf.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 0.026, 0.07, 0.008, 0, 0.19, 0, 0, 0, 0, 0, 0.19, 0, -0.026, 0.07, 0.008], 3));
  leaf.computeVertexNormals();
  const random = rng(21);
  const n = Math.round(2100 * quality.density);
  const leaves = new InstancedMesh(leaf, new MeshStandardMaterial({ color: 0x1c1c1c, side: DoubleSide, roughness: 0.6 }), n);
  leaves.castShadow = true;
  leaves.frustumCulled = false;
  const spots = Array.from({ length: n }, () => {
    const cluster = Math.floor(random() * 9);
    const c = rng(cluster + 40);
    const cx = -0.4 + (c() - 0.5) * 6;
    const cy = 12 + (c() - 0.5) * 3.4;
    const cz = 3 + (c() - 0.5) * 2.6;
    const r = 0.95 * Math.cbrt(random());
    const a = random() * 6.28;
    const b = Math.acos(2 * random() - 1);
    return { p: new Vector3(cx + r * Math.sin(b) * Math.cos(a) * 1.3, cy + r * Math.cos(b), cz + r * Math.sin(b) * Math.sin(a)), e: [random() * 6.28, random() * 6.28, random() * 6.28], k: 0.8 + random() * 0.7, w: random() * 6.28 };
  });
  const trunk = new MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const c = rng(i + 40);
    const to = new Vector3(-0.4 + (c() - 0.5) * 6, 12 + (c() - 0.5) * 3.4, 3 + (c() - 0.5) * 2.6);
    const from = new Vector3(1.6, 15.5, 3.4);
    const d = to.clone().sub(from);
    const b = new Mesh(new CylinderGeometry(0.022, 0.06, d.length(), 6), trunk);
    b.position.copy(from).addScaledVector(d, 0.5);
    b.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize());
    b.castShadow = true;
    scene.add(b);
  }
  scene.add(leaves);

  const sun = new DirectionalLight(0xffffff, Math.PI * 1.3);
  sun.target.position.set(1.5, 2.4, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadow, quality.shadow);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 60 });
  sun.shadow.radius = 0.028;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  let az = 0.72;
  let el = 0.72;
  const m = new Matrix4();
  const q = new Quaternion();
  const q2 = new Quaternion();
  const sc = new Vector3();
  const axis = new Vector3(0, 0, 1);

  return {
    scene,
    camera,
    grade: grade({ exposure: 1.02, white: 1.35, vignette: 0.12, grain: 0.05, bloom: 0, ao: 0.95, aoRadius: 0.9 }),
    update(f: Frame) {
      const day = f.still ? 0.3 : f.pin;
      const free = Math.max(Math.abs(f.px), Math.abs(f.py)) > 0.02;
      const ta = (free ? -f.px * 1.05 : lerp(0.95, 0.42, day)) + Math.sin(f.t * 0.11) * 0.05;
      const te = lerp(0.6, 0.95, Math.sin(day * Math.PI)) - f.py * 0.28;
      az = f.still ? 0.72 : damp(az, ta, 2.6, f.dt);
      el = f.still ? 0.76 : damp(el, te, 2.6, f.dt);
      sun.position.copy(sun.target.position).add(sc.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(30));

      spots.forEach((s, i) => {
        q.setFromAxisAngle(sc.set(Math.sin(s.e[0]), Math.cos(s.e[1]), Math.sin(s.e[2])).normalize(), s.e[0]);
        q2.setFromAxisAngle(axis, Math.sin(f.t * 1.1 + s.w + s.p.x) * 0.16);
        const drift = Math.sin(f.t * 0.5 + s.p.x * 0.6) * 0.05;
        leaves.setMatrixAt(i, m.compose(sc.set(s.p.x + drift, s.p.y + drift * 0.4, s.p.z), q2.multiply(q), new Vector3(s.k, s.k, s.k)));
      });
      leaves.instanceMatrix.needsUpdate = true;

      const dist = 15;
      const narrow = f.w / f.h < 0.9;
      const dx = lerp(-1.3, 1.3, f.pin) + f.px * 0.35;
      camera.position.set(1 + dx, 1.75 - f.py * 0.1, dist);
      const sx = narrow ? 2.6 : 2.1;
      const w = narrow ? 8.8 : 21;
      const h = narrow ? 8.8 : 9.6;
      frameSubject(camera, f, { w, h, dist: dist + 3, sx: sx - 1 - dx, sy: (narrow ? 3.7 : 4) - 1.75, cover: !narrow });
      gloss.res.value = [f.rw, f.rh];
    },
    before(renderer, f) {
      mirror.render(renderer, scene, camera, f.rw, f.rh, [floor]);
    },
  };
};

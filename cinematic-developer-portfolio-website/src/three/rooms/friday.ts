import { Color, CylinderGeometry, DirectionalLight, FogExp2, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, SphereGeometry, Vector3 } from "three";
import { glossFloor, Mirror } from "../mirror";
import { grade, type Frame, type RoomFactory } from "../types";
import { damp, frameSubject } from "../util";

const LEVEL = 2.55;
const ROOF = 7.5;

/**
 * F.R.I.D.A.Y: steel spheres on wires, carrying a voice as a wave.
 * The field remembers where the pointer has been and forgets slowly.
 */
export const friday: RoomFactory = ({ baked, env, quality }) => {
  const scene = new Scene();
  scene.background = new Color(0x010101);
  scene.fog = new FogExp2(0x020202, 0.035);
  scene.environment = env("studio");
  scene.environmentIntensity = 1.15;
  const camera = new PerspectiveCamera(32, 1, 0.1, 60);

  const nx = quality.density < 1 ? 20 : 27;
  const nz = quality.density < 1 ? 10 : 15;
  const gap = 11.4 / (nx - 1);
  const count = nx * nz;
  const steel = new MeshStandardMaterial({ color: new Color().setScalar(0.82), metalness: 1, roughness: 0.13 });
  const spheres = new InstancedMesh(new SphereGeometry(gap * 0.2, 24, 16), steel, count);
  const wires = new InstancedMesh(new CylinderGeometry(1, 1, 1, 4, 1, true), new MeshStandardMaterial({ color: new Color().setScalar(0.13), metalness: 0.6, roughness: 0.55, envMapIntensity: 0.4 }), count);
  spheres.frustumCulled = wires.frustumCulled = false;
  spheres.castShadow = true;
  scene.add(spheres, wires);

  const mirror = new Mirror(0, 0.5);
  const gloss = glossFloor(baked, mirror, { tone: 0.012, strength: 1, wobble: 0.012, blur: 0.9, stretch: 0.012, fresnel: [0.16, 0.75, 2] });
  const floor = new Mesh(new PlaneGeometry(60, 60), gloss.material);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const key = new DirectionalLight(0xffffff, 1.3);
  key.position.set(-1.5, 12, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(quality.shadow, quality.shadow);
  Object.assign(key.shadow.camera, { left: -7.5, right: 7.5, top: 6, bottom: -6, near: 1, far: 16 });
  key.shadow.radius = 0.09;
  key.shadow.bias = -0.001;
  scene.add(key);

  const memory = new Float32Array(count);
  const m = new Matrix4();
  const ray = new Vector3();
  const wire = 0.003;

  return {
    scene,
    camera,
    grade: grade({ exposure: 1.1, white: 5, vignette: 0.4, grain: 0.05, bloom: 0.3, threshold: 1.4, ao: 0.6, aoRadius: 0.5 }),
    update(f: Frame) {
      const dist = 10;
      camera.position.set(f.px * 1.1, 1.5 - f.py * 0.3 + f.pin * 0.7, dist - f.pin * 1.6);
      camera.rotation.set(0, Math.atan2(f.px * 1.1, dist + 6), 0);
      frameSubject(camera, f, { w: 8.8, h: 4.2, dist, sy: LEVEL - 0.15 - 1.5 });
      camera.updateMatrixWorld();

      let hx = 99;
      let hz = 99;
      if (f.hover) {
        ray.set((f.cx / f.w) * 2 - 1, 1 - (f.cy / f.h) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
        // Reach for the front third of the field at whatever height the pointer is.
        const d = (1.6 - camera.position.z) / ray.z;
        hx = camera.position.x + ray.x * d;
        hz = 1.6 - Math.min(2.6, Math.max(-1.2, (camera.position.y + ray.y * d - LEVEL) * 1.6));
      }
      const t = f.t;
      const phrase = 0.4 + 0.6 * Math.pow(Math.abs(Math.sin(t * 0.55) * Math.sin(t * 1.63 + 0.7)), 0.6);
      for (let j = 0, i = 0; j < nz; j++) {
        const z = (j - (nz - 1) / 2) * gap;
        for (let n = 0; n < nx; n++, i++) {
          const x = (n - (nx - 1) / 2) * gap;
          const d2 = (x - hx) * (x - hx) + (z - hz) * (z - hz);
          const touch = -1.05 * Math.exp(-d2 / 0.75);
          memory[i] = touch < memory[i] ? damp(memory[i], touch, 9, f.dt) : damp(memory[i], 0, 0.42, f.dt);
          const y =
            LEVEL + memory[i] +
            phrase * (0.56 * Math.sin(x * 0.92 - t * 1.25) * Math.cos(z * 0.6 + t * 0.33) + 0.17 * Math.sin(x * 2.4 + t * 2.2 + z * 0.9)) +
            0.12 * Math.sin(z * 1.1 - t * 0.7);
          spheres.setMatrixAt(i, m.makeTranslation(x, y, z));
          wires.setMatrixAt(i, m.makeScale(wire, ROOF - y, wire).setPosition(x, (ROOF + y) / 2, z));
        }
      }
      spheres.instanceMatrix.needsUpdate = wires.instanceMatrix.needsUpdate = true;
      gloss.res.value = [f.rw, f.rh];
    },
    before(renderer, f) {
      mirror.render(renderer, scene, camera, f.rw, f.rh, [floor]);
    },
  };
};

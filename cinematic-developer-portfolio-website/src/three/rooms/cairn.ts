import { Color, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, Vector3 } from "three";
import { mineral } from "../materials";
import { boulder } from "../rocks";
import { grade, type Frame, type RoomFactory } from "../types";
import { clamp, damp, frameSubject, lerp, settle } from "../util";

/** Half-sizes, sideways offset, tilt, turn. Bottom to top. */
const STONES = [
  { size: [1.52, 0.6, 1.24], x: 0, tilt: 0.018, turn: 0.3 },
  { size: [1.12, 0.49, 0.98], x: 0.17, tilt: -0.035, turn: 1.4 },
  { size: [0.88, 0.45, 0.8], x: -0.13, tilt: 0.05, turn: 2.6 },
  { size: [0.58, 0.36, 0.55], x: 0.1, tilt: -0.06, turn: 0.9 },
  { size: [0.33, 0.33, 0.32], x: -0.03, tilt: 0.04, turn: 2.1 },
] as const;

/** Five stones, one balance: each stands for one of the things Hassan works on. */
export const cairn: RoomFactory = ({ baked, env, quality, state }) => {
  const scene = new Scene();
  scene.background = new Color().setScalar(1.6);
  scene.environment = env("white");
  scene.environmentIntensity = 0.24;
  const camera = new PerspectiveCamera(30, 1, 0.1, 80);

  let y = 0;
  const detail = quality.density < 1 ? 14 : 22;
  const stones = STONES.map(({ size, x, tilt, turn }, i) => {
    const material = mineral(baked, {
      tone: 0.05, contrast: [0.6, 1.5], grain: 0.55, pits: 0.2, rough: [0.4, 0.78], scale: 0.5, bump: 0.3, rock: 0.35, env: 1.25,
      surface: /* glsl */ `
        float thread = smoothstep(.84, .98, texture2D(tMask, vMp.xy * .17 + vMp.z * .09 + ${(i * 0.23).toFixed(2)}).a);
        alb *= 1. + thread * 1.6;`,
    });
    const mesh = new Mesh(boulder(i + 3, detail, [...size], 0.15), material);
    mesh.castShadow = mesh.receiveShadow = true;
    y += size[1] * (i ? 0.9 : 0.84);
    const home = new Vector3(x, y, 0);
    y += size[1] * 0.9;
    scene.add(mesh);
    return { mesh, material, home, tilt, turn, on: 0 };
  });

  const floor = new Mesh(new PlaneGeometry(90, 90), new MeshStandardMaterial({ color: new Color().setScalar(0.92), roughness: 0.95, envMapIntensity: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const sun = new DirectionalLight(0xffffff, Math.PI * 1.75);
  sun.position.set(-6.4, 9.4, 4.4);
  sun.target.position.set(0.6, 1.4, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadow, quality.shadow);
  Object.assign(sun.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 24 });
  sun.shadow.radius = 0.22;
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  let clock = -1;
  return {
    scene,
    camera,
    grade: grade({ exposure: 1, white: 1.12, vignette: 0, grain: 0.035, bloom: 0, ao: 0.95, aoRadius: 0.75 }),
    update(f: Frame) {
      if (clock < 0 && f.enter > 0.45) clock = 0;
      if (clock >= 0) clock = f.still ? 9 : clock + f.dt;
      const active = state.active ?? -1;
      stones.forEach((s, i) => {
        const fall = clamp((clock - i * 0.24) / 0.95);
        s.on = f.still ? (active === i ? 1 : 0) : damp(s.on, active === i ? 1 : 0, 6, f.dt);
        s.material.color.setScalar(lerp(0.05, 0.86, s.on));
        s.mesh.visible = fall > 0;
        s.mesh.position.copy(s.home);
        s.mesh.position.y += (1 - settle(fall)) * 1.9;
        s.mesh.position.x += s.on * 0.07;
        s.mesh.rotation.set(s.tilt * 0.6, s.turn + s.on * 0.32, s.tilt + (1 - settle(fall)) * 0.12);
      });
      const dist = 9.5;
      const angle = f.px * 0.16 + (f.pin - 0.5) * 0.24;
      camera.position.set(Math.sin(angle) * dist, 1.55 - f.py * 0.12, Math.cos(angle) * dist);
      camera.rotation.set(0, angle, 0);
      frameSubject(camera, f, { w: 3.7, h: 4.5, dist, sy: 2.05 - 1.55 });
    },
  };
};

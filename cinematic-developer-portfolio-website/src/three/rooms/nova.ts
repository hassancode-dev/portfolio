import { CanvasTexture, Color, DirectionalLight, Fog, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { thread } from "../../content";
import { glossFloor, Mirror } from "../mirror";
import { grade, type Frame, type RoomFactory } from "../types";
import { damp, lerp, settle, smooth } from "../util";

const W = 2.7;
const H = 1.12;

function inscription(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round((1024 * H) / W);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  const paint = () => {
    const c = canvas.getContext("2d")!;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = "#fff";
    c.textBaseline = "alphabetic";
    for (let size = 92; size >= 40; size -= 6) {
      c.font = `400 ${size}px Archivo, "Helvetica Neue", Arial, sans-serif`;
      const lines: string[] = [];
      let line = "";
      for (const word of text.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (c.measureText(next).width > 880 && line) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
      if ((lines.length * size * 1.14 < 330 && lines.every((l) => c.measureText(l).width < 900)) || size <= 44) {
        lines.slice(0, 5).forEach((l, i) => c.fillText(l, 66, 66 + size * 0.78 + i * size * 1.14));
        break;
      }
    }
    texture.needsUpdate = true;
  };
  paint();
  void document.fonts?.load("400 80px Archivo").then(paint, () => {});
  return texture;
}

/**
 * LetsChat / NOVA: a conversation you can walk through. Messages are black
 * slabs in a white room; the newest stands closest, older ones fade into fog.
 */
export const nova: RoomFactory = ({ baked, env, quality, state }) => {
  const scene = new Scene();
  const air = new Color().setScalar(1.22);
  scene.background = air;
  scene.fog = new Fog(air, 6, 23);
  scene.environment = env("white");
  scene.environmentIntensity = 0.55;
  const camera = new PerspectiveCamera(34, 1, 0.1, 80);

  const glass = new MeshStandardMaterial({ color: new Color().setScalar(0.006), roughness: 0.1, envMapIntensity: 0.9 });
  const body = new RoundedBoxGeometry(W, H, 0.13, 2, 0.014);
  const face = new PlaneGeometry(W, H);
  interface Item { group: Group; slot: number; age: number; side: number }
  const items: Item[] = [];
  const say = (text: string, side: number, age: number) => {
    const group = new Group();
    const slab = new Mesh(body, glass);
    slab.castShadow = true;
    slab.position.y = H / 2;
    const label = new Mesh(face, new MeshBasicMaterial({ map: inscription(text), transparent: true, color: new Color().setScalar(1.5) }));
    label.position.set(0, H / 2, 0.067);
    group.add(slab, label);
    group.visible = false;
    scene.add(group);
    items.unshift({ group, slot: -1, age, side });
  };
  thread.forEach((text, i) => say(text, i % 2 ? 1 : -1, 9));
  items.forEach((it, i) => (it.slot = i));

  const mirror = new Mirror(0, 0.5);
  const gloss = glossFloor(baked, mirror, { tone: 0.93, strength: 1, wobble: 0.005, blur: 0.7, stretch: 0.012, fresnel: [0.26, 0.7, 1.7], bright: true });
  const floor = new Mesh(new PlaneGeometry(120, 120), gloss.material);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const sun = new DirectionalLight(0xffffff, Math.PI * 1.25);
  sun.position.set(-5, 11, -3);
  sun.target.position.set(0, 0, -9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadow, quality.shadow);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 30 });
  sun.shadow.radius = 0.14;
  sun.shadow.bias = -0.0012;
  scene.add(sun, sun.target);

  let focus = 0;
  let walk = 0;
  return {
    scene,
    camera,
    grade: grade({ exposure: 1, white: 1.12, vignette: 0, grain: 0.035, bloom: 0, ao: 0.7, aoRadius: 0.6 }),
    update(f: Frame) {
      const outbox: string[] = (state.outbox ??= []);
      while (outbox.length) {
        const last = items[0];
        say(outbox.shift()!, last ? -last.side : 1, 0);
        focus = 4.5;
        const old = items.length > 14 ? items.pop() : undefined;
        if (old) {
          scene.remove(old.group);
          const material = (old.group.children[1] as Mesh).material as MeshBasicMaterial;
          material.map?.dispose();
          material.dispose();
        }
      }
      focus = Math.max(0, focus - f.dt);
      walk = f.still ? 0 : damp(walk, focus > 0 ? 0 : f.pin * 3.4, focus > 0 ? 4 : 5, f.dt);

      const narrow = f.w / f.h < 0.9;
      const spread = narrow ? 1.05 : 2.05;
      items.forEach((it, i) => {
        it.age += f.dt;
        it.slot = f.still || it.slot < 0 ? i : damp(it.slot, i, 3.4, f.dt);
        const s = it.slot - walk;
        const g = it.group;
        g.visible = s > -1.7;
        const drop = f.still ? 0 : 1 - settle(it.age / 1.15);
        g.position.set(it.side * lerp(spread, spread * 0.9, smooth(0, 6, s)), drop * 2.4, -(narrow ? 6.2 : 4.9) - s * 2.05);
        g.rotation.y = -it.side * (narrow ? 0.16 : 0.34) + drop * 0.5 * it.side;
      });

      const dist = 5;
      camera.position.set(f.px * 0.5, 1.72 - f.py * 0.14, 0);
      camera.rotation.set(0, f.px * 0.05, 0);
      const k = Math.min(f.anchor.w / (narrow ? 4 : 6.1), f.anchor.h / 2.7);
      camera.fov = (2 * Math.atan(f.h / k / 2 / dist) * 180) / Math.PI;
      camera.aspect = f.w / f.h;
      const oy = f.anchor.y + f.anchor.h / 2 - f.h / 2;
      camera.setViewOffset(f.w, f.h, -(f.anchor.x + f.anchor.w / 2 - f.w / 2), -oy + 0.72 * k, f.w, f.h);
      gloss.res.value = [f.rw, f.rh];
    },
    before(renderer, f) {
      mirror.render(renderer, scene, camera, f.rw, f.rh, [floor]);
    },
  };
};

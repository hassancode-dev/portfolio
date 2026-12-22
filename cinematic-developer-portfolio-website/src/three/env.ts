import {
  BackSide,
  BoxGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Vector3,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { EnvKind } from "./types";

const glow = (v: number, side: typeof DoubleSide | typeof BackSide = DoubleSide) =>
  new MeshBasicMaterial({ color: new Color().setScalar(v), side });

function shell(scene: Scene, value: number) {
  scene.add(new Mesh(new BoxGeometry(30, 30, 30), glow(value, BackSide)));
}

function softbox(scene: Scene, w: number, h: number, value: number, at: [number, number, number]) {
  const m = new Mesh(new PlaneGeometry(w, h), glow(value));
  m.position.set(...at);
  m.lookAt(new Vector3());
  scene.add(m);
}

/** Reflections come from small lighting set-ups, built like a photo studio. */
const setups: Record<EnvKind, (s: Scene) => void> = {
  hall(s) {
    shell(s, 0.02);
    softbox(s, 14, 9, 1.5, [-3, 11, 5]);
    softbox(s, 3, 5, 5, [0, 1, -12]);
    softbox(s, 12, 6, 0.09, [2, 3, 12]);
  },
  studio(s) {
    shell(s, 0.012);
    softbox(s, 12, 2.2, 9, [0, 9, -2]);
    softbox(s, 12, 1.1, 5, [0, 9, 4.5]);
    softbox(s, 1.3, 11, 6, [-10, 2, 1]);
    softbox(s, 0.8, 9, 4, [10, 1, -3]);
    softbox(s, 8, 1, 0.7, [0, -4, 10]);
  },
  white(s) {
    shell(s, 0.85);
    softbox(s, 13, 13, 2.4, [-3, 11, 3]);
    softbox(s, 1.4, 14, 0.02, [9, 0, -7]);
    softbox(s, 1, 14, 0.02, [-10, 0, -5]);
    softbox(s, 26, 8, 0.32, [0, -11, 0]);
  },
  gallery(s) {
    shell(s, 0.035);
    softbox(s, 0.9, 18, 4.5, [-3.8, 1, 12]);
    softbox(s, 0.45, 18, 3, [4.8, 0, 12]);
    softbox(s, 18, 0.7, 3.2, [0, 5.4, 12]);
    softbox(s, 14, 3, 3, [0, 12, 2]);
    softbox(s, 9, 7, 0.16, [2, -3, 12]);
  },
};

export function envMaps(renderer: WebGLRenderer) {
  const cache = new Map<EnvKind, Texture>();
  return (kind: EnvKind) => {
    const hit = cache.get(kind);
    if (hit) return hit;
    const scene = new Scene();
    setups[kind](scene);
    const generator = new PMREMGenerator(renderer);
    const texture = generator.fromScene(scene, 0.015, 0.1, 60).texture;
    generator.dispose();
    cache.set(kind, texture);
    return texture;
  };
}

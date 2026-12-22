import { PerspectiveCamera } from "three";
import type { Frame } from "./types";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent smoothing. */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
/** Lands with a small, heavy settle rather than a cartoon bounce. */
export const settle = (t: number) => {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3) * Math.cos(x * 7.5);
};

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash3 = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const u = f(x - xi);
  const v = f(y - yi);
  const w = f(z - zi);
  const c = (a: number, b: number, d: number) => hash3(xi + a, yi + b, zi + d);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}

export function fbm3(x: number, y: number, z: number, octaves = 4, gain = 0.5) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x, y, z);
    norm += amp;
    amp *= gain;
    x = x * 2.03 + 11.3;
    y = y * 2.03 + 7.1;
    z = z * 2.03 + 3.7;
  }
  return sum / norm;
}

/**
 * Architectural framing. The camera never pitches, so verticals stay vertical;
 * composition is done with a lens shift, like a view camera. The subject
 * (w × h metres, at `dist`, centred `sx`,`sy` off the optical axis) is placed
 * exactly over the anchor element from the page layout.
 */
export function frameSubject(
  cam: PerspectiveCamera,
  f: Frame,
  o: { w: number; h: number; dist: number; sx?: number; sy?: number; relax?: number; cover?: boolean },
) {
  const a = f.anchor;
  const fit = o.cover ? Math.max : Math.min;
  const k = fit(a.w / o.w, a.h / o.h);
  const keep = 1 - (o.relax ?? 0);
  cam.fov = (2 * Math.atan(f.h / k / 2 / o.dist) * 180) / Math.PI;
  cam.aspect = f.w / f.h;
  const ox = a.x + a.w / 2 - f.w / 2;
  const oy = a.y + a.h / 2 - f.h / 2;
  cam.setViewOffset(f.w, f.h, (-ox + (o.sx ?? 0) * k) * keep, (-oy - (o.sy ?? 0) * k) * keep, f.w, f.h);
  return k;
}

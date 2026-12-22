import type { PerspectiveCamera, Scene, Texture, WebGLRenderer } from "three";

export type EnvKind = "hall" | "studio" | "white" | "gallery";

export interface Quality {
  samples: number;
  maxDpr: number;
  ao: boolean;
  beams: number;
  shadow: number;
  taps: number;
  search: number;
  /** Multiplier for instance counts. */
  density: number;
  texture: number;
}

export interface Baked {
  /** R cloud, G grain, B pits, A veins. Tileable. */
  mask: Texture;
  /** RG fine relief, BA rock relief. Tileable. */
  relief: Texture;
}

export interface Ctx {
  renderer: WebGLRenderer;
  quality: Quality;
  baked: Baked;
  env(kind: EnvKind): Texture;
  /** Shared mutable state between the page and the room. */
  state: Record<string, any>;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Frame {
  t: number;
  dt: number;
  /** Canvas size in CSS pixels. */
  w: number;
  h: number;
  /** Render size in device pixels. */
  rw: number;
  rh: number;
  /** 0 → 1 while the section's top edge travels up the viewport. */
  enter: number;
  /** 0 → 1 while the stage is pinned. */
  pin: number;
  /** 0 → 1 while the section's bottom edge travels up the viewport. */
  leave: number;
  anchor: Rect;
  /** Smoothed pointer, −1..1. Relaxes to 0 when the pointer rests. */
  px: number;
  py: number;
  /** Pointer in canvas pixels, and whether one is present. */
  cx: number;
  cy: number;
  hover: boolean;
  down: boolean;
  view: string;
  /** True when continuous motion is off (reduced motion or slow device). */
  still: boolean;
}

export interface Grade {
  exposure: number;
  /** Scene value that prints as pure white. */
  white: number;
  vignette: number;
  grain: number;
  bloom: number;
  threshold: number;
  ao: number;
  aoRadius: number;
  /** Strength of light shafts. Needs `beam`. */
  beams: number;
}

export interface Room {
  scene: Scene;
  camera: PerspectiveCamera;
  grade: Grade;
  update(f: Frame): void;
  /** Extra passes before the main render (reflections). */
  before?(renderer: WebGLRenderer, f: Frame): void;
  /** Shadow-casting light that also lights the air. */
  beam?: { light: import("three").DirectionalLight; min: import("three").Vector3; max: import("three").Vector3 };
}

export type RoomFactory = (ctx: Ctx) => Room;

export const grade = (g: Partial<Grade>): Grade => ({
  exposure: 1,
  white: 6,
  vignette: 0.35,
  grain: 0.05,
  bloom: 0.25,
  threshold: 1,
  ao: 0.9,
  aoRadius: 0.8,
  beams: 0,
  ...g,
});

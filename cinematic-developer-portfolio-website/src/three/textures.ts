import {
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
  WebGLRenderTarget,
  type ShaderMaterial,
  type WebGLRenderer,
} from "three";
import { draw, NOISE, pass } from "./fullscreen";
import type { Baked } from "./types";

const MASK = /* glsl */ `
varying vec2 vUv;
${NOISE}
void main() {
  float cloud = fbm(vUv, 3., 8, .52);
  vec2 w = vec2(fbm(vUv + .17, 4., 5, .5), fbm(vUv + .61, 4., 5, .5)) - .5;
  float vein = ridged(vUv + w * .3, 3., 5);
  float grain = fbm(vUv, 90., 3, .65);
  float pit = max(pits(vUv, 34., .4, .22), pits(vUv + .37, 90., .42, .3) * .8);
  gl_FragColor = vec4(clamp((cloud - .3) / .4, 0., 1.), clamp((grain - .22) / .56, 0., 1.), pit, vein);
}`;

const RELIEF = /* glsl */ `
varying vec2 vUv;
uniform float uSize;
${NOISE}
float fine(vec2 uv) { return fbm(uv, 90., 4, .6) * .3 + fbm(uv, 7., 5, .5) * .6 - max(pits(uv, 34., .4, .22), pits(uv + .37, 90., .42, .3) * .7) * .32; }
float rock(vec2 uv) { return fbm(uv, 4., 9, .57) * .8 + ridged(uv, 6., 6) * .3; }
void main() {
  vec2 e = vec2(1. / uSize, 0.);
  float a = fine(vUv), r = rock(vUv);
  vec2 g = vec2(a - fine(vUv + e.xy), a - fine(vUv + e.yx)) * uSize * .013;
  vec2 k = vec2(r - rock(vUv + e.xy), r - rock(vUv + e.yx)) * uSize * .055;
  gl_FragColor = vec4(g, k) * .5 + .5;
}`;

function bake(renderer: WebGLRenderer, size: number, material: ShaderMaterial) {
  const target = new WebGLRenderTarget(size, size, {
    format: RGBAFormat,
    type: UnsignedByteType,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  target.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  draw(renderer, material, target);
  renderer.setRenderTarget(null);
  material.dispose();
  return target.texture;
}

/** Stone is never downloaded. It is grown on the GPU in a few milliseconds. */
export function bakeTextures(renderer: WebGLRenderer, size: number): Baked {
  return {
    mask: bake(renderer, size, pass(MASK, {})),
    relief: bake(renderer, size, pass(RELIEF, { uSize: { value: size } })),
  };
}

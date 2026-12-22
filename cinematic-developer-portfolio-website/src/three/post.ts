import {
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  NearestFilter,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { draw, pass } from "./fullscreen";
import type { Quality, Room } from "./types";

const FX = /* glsl */ `
#include <packing>
varying vec2 vUv;
uniform sampler2D tDepth, tShadow;
uniform mat4 uInv, uCam, uLight;
uniform vec2 uTexel;
uniform vec3 uAo;   // radius in metres, strength, pixels per metre at 1 m
uniform float uBeam;
uniform vec3 uB0, uB1;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 at(vec2 uv) { vec4 p = uInv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2. - 1., 1.); return p.xyz / p.w; }

void main() {
  float z = texture2D(tDepth, vUv).x;
  vec3 P = at(vUv);
  float n = ign(gl_FragCoord.xy);
  float ao = 1., glow = 0.;

  #ifdef USE_AO
  if (z < 1. && uAo.y > 0.) {
    vec3 r = at(vUv + vec2(uTexel.x, 0.)) - P, l = P - at(vUv - vec2(uTexel.x, 0.));
    vec3 u = at(vUv + vec2(0., uTexel.y)) - P, d = P - at(vUv - vec2(0., uTexel.y));
    vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float R = min(uAo.z * uAo.x / -P.z, 140.), R2 = uAo.x * uAo.x, sum = 0.;
    if (R > 1.) {
      for (int i = 0; i < 11; i++) {
        float a = (float(i) + n) / 11., t = float(i) * 4.4 + n * 6.2831853;
        vec3 v = at(vUv + vec2(cos(t), sin(t)) * a * R * uTexel) - P;
        float vv = dot(v, v), vn = dot(v, N) - .012 * -P.z * .1;
        float f = max(R2 - vv, 0.);
        sum += f * f * f * max(vn / (vv + .01 * R2), 0.);
      }
      ao = max(0., 1. - sum * uAo.y * 5. * uAo.x / (R2 * R2 * R2 * 11.));
    }
  }
  #endif

  #ifdef BEAM_STEPS
  if (uBeam > 0.) {
    vec3 ro = uCam[3].xyz, rd = (uCam * vec4(P, 1.)).xyz - ro;
    float len = length(rd); rd /= len;
    vec3 a = (uB0 - ro) / rd, b = (uB1 - ro) / rd, lo = min(a, b), hi = max(a, b);
    float t0 = max(max(lo.x, max(lo.y, lo.z)), 0.), t1 = min(min(hi.x, min(hi.y, hi.z)), len);
    if (t1 > t0) {
      float dt = (t1 - t0) / float(BEAM_STEPS), t = t0 + dt * n;
      for (int i = 0; i < BEAM_STEPS; i++) {
        vec4 s = uLight * vec4(ro + rd * t, 1.); s.xyz /= s.w;
        if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1. && s.z < 1.)
          glow += step(s.z - .002, unpackRGBAToDepth(texture2D(tShadow, s.xy))) * exp(-t * .035);
        t += dt;
      }
      glow *= dt * uBeam;
    }
  }
  #endif
  gl_FragColor = vec4(ao, glow, -P.z, 1.);
}`;

const FX_BLUR = /* glsl */ `
varying vec2 vUv; uniform sampler2D tFx; uniform vec2 uDir;
void main() {
  vec4 c = texture2D(tFx, vUv); vec2 s = c.xy; float n = 1.;
  for (int i = -4; i <= 4; i++) {
    if (i == 0) continue;
    vec4 q = texture2D(tFx, vUv + uDir * float(i));
    float w = exp(-float(i * i) * .09) * max(0., 1. - abs(q.z - c.z) / (c.z * .05 + .03));
    s += q.xy * w; n += w;
  }
  gl_FragColor = vec4(s / n, c.z, 1.);
}`;

const BRIGHT = /* glsl */ `
varying vec2 vUv; uniform sampler2D tHdr; uniform vec2 uTexel; uniform float uKnee;
float l(vec2 o) { return min(dot(texture2D(tHdr, vUv + o * uTexel).rgb, vec3(.2126, .7152, .0722)), 24.); }
void main() {
  float v = (l(vec2(-1., -1.)) + l(vec2(1., -1.)) + l(vec2(-1., 1.)) + l(vec2(1., 1.))) * .25;
  gl_FragColor = vec4(vec3(max(v - uKnee, 0.)), 1.);
}`;

const BLUR = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uDir;
void main() {
  float s = texture2D(tSrc, vUv).r * .227;
  s += (texture2D(tSrc, vUv + uDir * 1.385).r + texture2D(tSrc, vUv - uDir * 1.385).r) * .316;
  s += (texture2D(tSrc, vUv + uDir * 3.231).r + texture2D(tSrc, vUv - uDir * 3.231).r) * .0703;
  gl_FragColor = vec4(vec3(s), 1.);
}`;

/** The print: everything ends as a black-and-white photograph. */
const PRINT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tHdr, tFx, tB0, tB1;
uniform vec4 uGrade; // exposure, white, vignette, grain
uniform vec4 uMix;   // ao, bloom, seed, —
uniform vec2 uRes;
float film(float x) { return (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); }
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  float l = dot(texture2D(tHdr, vUv).rgb, vec3(.2126, .7152, .0722));
  vec4 fx = texture2D(tFx, vUv);
  l = l * mix(1., fx.r, uMix.x) + fx.g;
  l += (texture2D(tB0, vUv).r * .5 + texture2D(tB1, vUv).r * .5) * uMix.y;
  vec2 q = (vUv - .5) * vec2(min(uRes.x / uRes.y, 1.4), 1.);
  l *= uGrade.x * (1. - uGrade.z * smoothstep(.25, 1., length(q)));
  l = pow(clamp(film(max(l, 0.)) / film(uGrade.y), 0., 1.), 1. / 2.2);
  float g = h(gl_FragCoord.xy + uMix.z) + h(gl_FragCoord.yx + uMix.z + 17.) - 1.;
  l += g * uGrade.w * smoothstep(1., .75, l) * (.35 + .65 * smoothstep(0., .25, l)) + (h(gl_FragCoord.xy * 1.7) - .5) / 255.;
  gl_FragColor = vec4(vec3(l), 1.);
}`;

const rt = (extra: object = {}) =>
  new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...extra });

export class Post {
  readonly hdr: WebGLRenderTarget;
  private fxA = rt({ minFilter: LinearFilter });
  private fxB = rt();
  private b0 = rt();
  private b0t = rt();
  private b1 = rt();
  private b1t = rt();
  private w = 0;
  private h = 0;
  private fx;
  private fxBlur = pass(FX_BLUR, { tFx: { value: null }, uDir: { value: new Vector2() } });
  private bright = pass(BRIGHT, { tHdr: { value: null }, uTexel: { value: new Vector2() }, uKnee: { value: 1 } });
  private blur = pass(BLUR, { tSrc: { value: null }, uDir: { value: new Vector2() } });
  private print = pass(PRINT, {
    tHdr: { value: null },
    tFx: { value: null },
    tB0: { value: null },
    tB1: { value: null },
    uGrade: { value: new Vector4() },
    uMix: { value: new Vector4() },
    uRes: { value: new Vector2() },
  });
  /** Can be switched off at runtime when a device struggles. */
  effects = true;

  constructor(
    private renderer: WebGLRenderer,
    quality: Quality,
  ) {
    const depth = new DepthTexture(4, 4, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.hdr = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: quality.samples, depthTexture: depth });
    this.fx = pass(
      FX,
      {
        tDepth: { value: depth },
        tShadow: { value: null },
        uInv: { value: new Matrix4() },
        uCam: { value: new Matrix4() },
        uLight: { value: new Matrix4() },
        uTexel: { value: new Vector2() },
        uAo: { value: new Vector3() },
        uBeam: { value: 0 },
        uB0: { value: new Vector3() },
        uB1: { value: new Vector3() },
      },
      { ...(quality.ao ? { USE_AO: 1 } : {}), ...(quality.beams ? { BEAM_STEPS: quality.beams } : {}) },
    );
  }

  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    const s = (t: WebGLRenderTarget, k: number) => t.setSize(Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k)));
    this.hdr.setSize(w, h);
    s(this.fxA, 2);
    s(this.fxB, 2);
    s(this.b0, 4);
    s(this.b0t, 4);
    s(this.b1, 16);
    s(this.b1t, 16);
  }

  /** Renders `room` and prints rows `top`..`top + rows` (device px) to the canvas. */
  render(room: Room, top: number, rows: number, seed: number) {
    const { renderer, w, h } = this;
    const { grade, camera, beam } = room;
    const y = h - top - rows;
    const cut = (t: WebGLRenderTarget) => {
      const k = t.height / h;
      t.scissorTest = true;
      t.scissor.set(0, Math.max(0, Math.floor(y * k) - 8), t.width, Math.ceil(rows * k) + 16);
      return t;
    };

    renderer.autoClear = true;
    renderer.setRenderTarget(cut(this.hdr));
    renderer.render(room.scene, camera);
    renderer.autoClear = false;

    const fx = this.fx.uniforms;
    const useFx = this.effects && (grade.ao > 0 || grade.beams > 0);
    if (useFx) {
      fx.uInv.value.copy(camera.projectionMatrixInverse);
      fx.uCam.value.copy(camera.matrixWorld);
      fx.uTexel.value.set(1 / this.fxA.width, 1 / this.fxA.height);
      fx.uAo.value.set(grade.aoRadius, grade.ao > 0 ? 1 : 0, camera.projectionMatrix.elements[5] * 0.5 * this.fxA.height);
      const map = beam?.light.shadow.map;
      fx.uBeam.value = beam && map ? grade.beams : 0;
      if (beam && map) {
        fx.tShadow.value = map.texture;
        fx.uLight.value.copy(beam.light.shadow.matrix);
        fx.uB0.value.copy(beam.min);
        fx.uB1.value.copy(beam.max);
      }
      draw(renderer, this.fx, cut(this.fxA));
      this.fxBlur.uniforms.tFx.value = this.fxA.texture;
      this.fxBlur.uniforms.uDir.value.set(1 / this.fxA.width, 0);
      draw(renderer, this.fxBlur, cut(this.fxB));
      this.fxBlur.uniforms.tFx.value = this.fxB.texture;
      this.fxBlur.uniforms.uDir.value.set(0, 1 / this.fxA.height);
      draw(renderer, this.fxBlur, cut(this.fxA));
    }

    if (grade.bloom > 0) {
      this.bright.uniforms.tHdr.value = this.hdr.texture;
      this.bright.uniforms.uTexel.value.set(1 / w, 1 / h);
      this.bright.uniforms.uKnee.value = grade.threshold;
      draw(renderer, this.bright, cut(this.b0));
      this.gauss(this.b0, this.b0t, 1, cut);
      this.gauss(this.b0, this.b0t, 2, cut);
      this.blur.uniforms.tSrc.value = this.b0.texture;
      this.blur.uniforms.uDir.value.set(1.5 / this.b0.width, 1.5 / this.b0.height);
      draw(renderer, this.blur, cut(this.b1));
      this.gauss(this.b1, this.b1t, 1, cut);
      this.gauss(this.b1, this.b1t, 2, cut);
    }

    const p = this.print.uniforms;
    p.tHdr.value = this.hdr.texture;
    p.tFx.value = this.fxA.texture;
    p.tB0.value = this.b0.texture;
    p.tB1.value = this.b1.texture;
    p.uGrade.value.set(grade.exposure, grade.white, grade.vignette, grade.grain);
    p.uMix.value.set(useFx ? grade.ao : 0, grade.bloom, seed, 0);
    p.uRes.value.set(w, h);
    if (!useFx) p.tFx.value = null;
    renderer.setScissorTest(true);
    renderer.setScissor(0, y, w, rows);
    draw(renderer, this.print, null);
    renderer.setScissorTest(false);
  }

  private gauss(a: WebGLRenderTarget, b: WebGLRenderTarget, step: number, cut: (t: WebGLRenderTarget) => WebGLRenderTarget) {
    const u = this.blur.uniforms;
    u.tSrc.value = a.texture;
    u.uDir.value.set(step / a.width, 0);
    draw(this.renderer, this.blur, cut(b));
    u.tSrc.value = b.texture;
    u.uDir.value.set(0, step / a.height);
    draw(this.renderer, this.blur, cut(a));
  }
}

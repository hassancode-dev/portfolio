import { Color, Mesh, PerspectiveCamera, PlaneGeometry, Scene, SpotLight } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mineral } from "../materials";
import { grade, type Frame, type Rect, type RoomFactory } from "../types";
import { damp, lerp } from "../util";

/** Twelve materials, one shader. Order matches `tools` in content.ts. */
const PARS = /* glsl */ `
uniform float uKind;
float N(vec2 p) { return texture2D(tMask, p).r; }
const vec2 HEART = vec2(-.2, -.62);
float ring(vec2 q) { return fract((length((q - HEART) * vec2(1., 1.1)) + (N(q * .35) - .5) * .16 + (N(q * 1.7) - .5) * .018) * 14.); }
float split(vec2 q) { vec2 v = q - HEART; return smoothstep(.045, 0., abs(sin(atan(v.y, v.x) * 5. + 1.9 + (N(q * .5) - .5) * 1.1))) * smoothstep(.35, 1., length(v)); }
float seamline(vec2 q) { return smoothstep(.009, 0., abs(q.y - .17)); }
float relief(int k, vec2 q) {
  if (k == 1) return -.012 * seamline(q) - texture2D(tMask, q * .9 + .3).b * .012;
  if (k == 2) return .006 * sin(length(q - vec2(-1.1, .8)) * 30. + N(q * .4) * 15.) * smoothstep(.25, .8, N(q * .7 + .2)) + N(q * .9) * .022;
  if (k == 4) return .0045 * sin(q.x * 9. + 2.2 * sin(q.y * 6.5 + 1.)) + .003 * sin(q.y * 13. + q.x * 4.);
  if (k == 6) { float n = N(q * .36 + .13) * 6. + q.y * 1.6, f = fract(n); return (floor(n) + smoothstep(.3, .6, f)) * .014 + N(q * 1.4) * .012; }
  if (k == 7) return .03 * abs(sin(q.x * 31.416));
  if (k == 8) { float r = length(q - vec2(.8, -.7)); return .005 * sin(r * 34. + N(q * .3) * 8.) * smoothstep(1.5, .45, r) + N(q * .22) * .07; }
  if (k == 9) return smoothstep(0., .8, ring(q)) * .004 - split(q) * .02;
  if (k == 10) return texture2D(tMask, vec2(q.x * .16, q.y * 15.)).g * .0026;
  if (k == 11) return .016 * sin((q.y + .15 * sin(q.x * 5. + .7) + .05 * sin(q.x * 11. - 1.)) * 52.);
  return 0.;
}`;

const SURFACE = /* glsl */ `
int k = int(uKind + .5);
bool face = mW.z > .5;
vec2 q = face ? vMp.xy : mW.x > .5 ? vMp.zy + vec2(.7, 0.) : vMp.xz + vec2(0., .7);
float e = .0035, h0 = relief(k, q);
vec2 dh = vec2(h0 - relief(k, q + vec2(e, 0.)), h0 - relief(k, q + vec2(0., e))) / e;
vec3 gg = face ? vec3(dh, 0.) : mW.x > .5 ? vec3(0., dh.y, dh.x) : vec3(dh.x, 0., dh.y);
if (k == 0) { alb = .075 * (.5 + mk.r * 1.2) * (1. - mk.b * .5); rgh = .88; grad = triGrad(vMp * .55 + 3., mW, 1.) * 1.1; }
else if (k == 1) { alb = .36 * (.78 + mk.r * .4) * (1. - .45 * seamline(q)) * (1. - texture2D(tMask, q * .9 + .3).b * .5); rgh = .88; grad = grad * .5 + gg; }
else if (k == 2) { alb = .8 * (.94 + mk.r * .08); rgh = .82; grad = grad * .2 + gg; }
else if (k == 3) {
  float a = texture2D(tMask, q * .3 + vec2(.12, .4)).a, b = texture2D(tMask, q * .66 + vec2(.7, .1)).a;
  float vein = clamp(smoothstep(.58, .9, a) * .85 + smoothstep(.7, .95, b) * .4, 0., 1.);
  alb = mix(.82, .1, vein) * (.92 + mk.r * .12); rgh = .13; grad = vec3(0.);
}
else if (k == 4) { alb = .8; mtl = 1.; rgh = .055; grad = gg; }
else if (k == 5) { alb = .015; rgh = .03; grad = vec3(0.); }
else if (k == 6) { alb = .1 * (.7 + mk.r * .7); rgh = .58; grad = grad * .4 + gg; }
else if (k == 7) { alb = .7; mtl = 1.; rgh = .3; grad = gg; }
else if (k == 8) { alb = .006; rgh = .07; grad = gg * 1.3; }
else if (k == 9) { float r = ring(q); alb = mix(.1, .36, smoothstep(0., .5, r) * smoothstep(1., .82, r)) * (.8 + mk.r * .4) * (1. - split(q) * .85); rgh = .72; grad = grad * .3 + gg; }
else if (k == 10) { alb = .6 * (.85 + texture2D(tMask, vec2(q.x * .16, q.y * 15.)).g * .3); mtl = 1.; rgh = .36; grad = gg; }
else { alb = .72 * (.95 + mk.r * .08); rgh = .7; grad = grad * .1 + gg; }`;

const FINISH = /* glsl */ `
if (k == 5) {
  vec2 a = abs(q) * 2.;
  float edge = pow(max(a.x, a.y), 9.), bubble = texture2D(tMask, q * .42 + .53).b;
  gl_FragColor.rgb += .012 + .03 * smoothstep(-.5, .5, q.y) + edge * .13 + bubble * .07 + smoothstep(.02, 0., abs(q.x * .8 + q.y - .28)) * .03;
}`;

/** The material library: every tool is a sample on the wall. The pointer is the lamp. */
export const samples: RoomFactory = ({ baked, env, quality, state }) => {
  const scene = new Scene();
  scene.background = new Color(0x020202);
  scene.environment = env("gallery");
  scene.environmentIntensity = 0.75;
  const camera = new PerspectiveCamera(30, 1, 0.1, 40);
  const DIST = 8;

  const geometry = new RoundedBoxGeometry(1, 1, 0.3, 2, 0.018);
  const tiles = Array.from({ length: 12 }, (_, i) => {
    const mesh = new Mesh(geometry, mineral(baked, { tone: 1, contrast: [0, 1], scale: 0.55, bump: 0.5, uniforms: { uKind: { value: i } }, pars: PARS, surface: SURFACE, finish: FINISH }));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return { mesh, out: 0 };
  });
  const wall = new Mesh(new PlaneGeometry(60, 40), mineral(baked, { tone: 0.06, contrast: [0.65, 1.2], grain: 0.3, pits: 0, scale: 0.24, bump: 0.22, rough: [0.75, 0.95], world: true }));
  wall.position.z = -0.42;
  wall.receiveShadow = true;
  scene.add(wall);

  const lamp = new SpotLight(0xffffff, 60, 0, 1.12, 0.9, 1.7);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.6;
  lamp.shadow.camera.far = 14;
  lamp.shadow.radius = -3.5;
  lamp.shadow.bias = -0.002;
  lamp.shadow.normalBias = 0.015;
  scene.add(lamp, lamp.target);
  const pos = { x: 0, y: 0 };

  return {
    scene,
    camera,
    grade: grade({ exposure: 1.1, white: 4, vignette: 0.3, grain: 0.05, bloom: 0.2, threshold: 1.2, ao: 0.9, aoRadius: 0.35 }),
    update(f: Frame) {
      let cells: Rect[] | undefined = state.cells?.();
      if (!cells?.length) {
        const s = Math.min((f.anchor.w - 5 * 24) / 6, 220);
        cells = tiles.map((_, i) => ({ x: f.anchor.x + (i % 6) * (s + 24), y: f.anchor.y + Math.floor(i / 6) * (s + 64), w: s, h: s }));
      }
      const k = cells[0].w || 100;
      const active = state.active ?? -1;
      const ex = f.px * 1.1;
      const ey = -f.py * 0.7;
      camera.fov = (2 * Math.atan(f.h / k / 2 / DIST) * 180) / Math.PI;
      camera.aspect = f.w / f.h;
      camera.position.set(ex, ey, DIST);
      // Off-axis frustum: the front faces stay glued to the page grid while the depth moves.
      camera.setViewOffset(f.w, f.h, -ex * k, ey * k, f.w, f.h);

      tiles.forEach(({ mesh }, i) => {
        const c = cells![i];
        const t = tiles[i];
        t.out = f.still ? +(active === i) : damp(t.out, active === i ? 1 : 0, 7, f.dt);
        mesh.position.set((c.x + c.w / 2 - f.w / 2) / k, -(c.y + c.h / 2 - f.h / 2) / k, -0.15 + t.out * 0.42);
        mesh.rotation.set(t.out * (-0.05 + f.py * 0.1), t.out * (0.16 + f.px * 0.12), 0);
      });

      const wide = f.w / k;
      const tall = f.h / k;
      const tx = f.hover ? (f.cx - f.w / 2) / k : Math.sin(f.t * 0.23 - 0.9) * wide * 0.36;
      const ty = f.hover ? -(f.cy - f.h / 2) / k : 0.7 + Math.sin(f.t * 0.31) * tall * 0.16;
      pos.x = f.still ? -wide * 0.18 : damp(pos.x, tx, 3.2, f.dt);
      pos.y = f.still ? tall * 0.22 : damp(pos.y, ty, 3.2, f.dt);
      lamp.position.set(pos.x, pos.y, 2.5);
      lamp.target.position.set(lerp(pos.x, 0, 0.25), lerp(pos.y, 0, 0.25), -0.4);
      lamp.intensity = 27 * Math.max(1, wide / 7);
      lamp.shadow.needsUpdate = quality.shadow > 0;
    },
  };
};

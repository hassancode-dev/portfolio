import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { grade, type Frame, type RoomFactory } from "../types";
import { clamp, damp, lerp, rng, smooth } from "../util";

/** The whole landscape is a function of distance travelled. Nothing is stored. */
const WORLD = /* glsl */ `
uniform float uS, uT;
uniform vec3 uCar, uFwd, uOn0, uOn1;
float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p, int oct) {
  float s = 0., a = .5;
  for (int i = 0; i < 6; i++) { if (i >= oct) break; s += a * vn(p); p = p * 2.03 + vec2(17.3, 9.1); a *= .5; }
  return s;
}
float roadX(float s) { return 30. * sin(s * .0068) + 13. * sin(s * .0149 + 1.3); }
float roadY(float s) { return 7. * sin(s * .0052 + .6) + 3. * sin(s * .0123); }
float hill(float u, float s) {
  float a = abs(u);
  vec2 w = vec2(roadX(s) + u, s);
  float n = fbm(w * .0125, 5), up = smoothstep(5., 95., a);
  float h = u > 0.
    ? up * (6. + n * n * 118.)
    : -smoothstep(5., 60., a) * 13. + smoothstep(75., 240., a) * (fbm(w * .0052 + 40., 5) * 185. - 26.) + up * n * 9.;
  return h + smoothstep(4., 6.2, a) * (.3 + 1.25 * fbm(w * .21, 3));
}
const vec3 MOON = vec3(-.62, .42, -.66);
float air(vec3 d) {
  float h = exp(-max(d.y, 0.) * 6.);
  float side = max(dot(normalize(vec3(d.x, 0., d.z) + 1e-4), normalize(vec3(MOON.x, 0., MOON.z))), 0.);
  return .005 + h * (.05 + .13 * side * side * side);
}
float light(vec3 p, vec3 n) {
  float l = .014 + .022 * n.y + max(dot(n, MOON), 0.) * .27;
  vec3 v = p - (uCar + uFwd * 2.2 + vec3(0., .62, 0.)); float d = length(v); v /= d;
  float c = dot(v, normalize(uFwd + vec3(0., -.03, 0.)));
  l += 24. * (smoothstep(.86, .99, c) * .5 + smoothstep(.983, .9995, c) * 1.3) * (.1 + max(dot(n, -v), 0.)) / (1. + d * d * .0085);
  vec3 b = p - (uCar - uFwd * 2.35 + vec3(0., .72, 0.)); float bb = dot(b, b);
  l += .5 * max(dot(b, -uFwd) / sqrt(bb), 0.) / (1. + bb * .5);
  vec3 o0 = p - uOn0, o1 = p - uOn1;
  l += 5. * max(o0.z / length(o0), 0.) * (.1 + max(dot(n, -normalize(o0)), 0.)) / (1. + dot(o0, o0) * .02);
  l += 5. * max(o1.z / length(o1), 0.) * (.1 + max(dot(n, -normalize(o1)), 0.)) / (1. + dot(o1, o1) * .02);
  return l;
}
float haze(float l, vec3 p) {
  vec3 d = p - cameraPosition; float dist = length(d);
  return mix(air(d / dist), l, exp(-pow(dist * .0043, 1.6)));
}`;

const roadX = (s: number) => 30 * Math.sin(s * 0.0068) + 13 * Math.sin(s * 0.0149 + 1.3);
const roadY = (s: number) => 7 * Math.sin(s * 0.0052 + 0.6) + 3 * Math.sin(s * 0.0123);

function terrain() {
  const cols = 132;
  const rows = 230;
  const u = new Float32Array((cols + 1) * (rows + 1) * 3);
  const index: number[] = [];
  for (let j = 0, k = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++, k += 3) {
      const v = (i / cols) * 2 - 1;
      const a = Math.abs(v);
      u[k] = Math.sign(v) * (a * 13 + Math.pow(a, 3.1) * 262);
      u[k + 2] = j;
      if (i < cols && j < rows) {
        const p = j * (cols + 1) + i;
        index.push(p, p + 1, p + cols + 1, p + 1, p + cols + 2, p + cols + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(u, 3));
  g.setIndex(index);
  return g;
}

function conifer(seed: number) {
  const r = rng(seed);
  const pos: number[] = [];
  const nor: number[] = [];
  const shade: number[] = [];
  const tiers = 11;
  const n = 11;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1);
    const y = lerp(0.1, 0.92, k);
    const radius = lerp(0.23, 0.018, Math.pow(k, 0.8)) * (0.85 + r() * 0.3);
    const tip = y + lerp(0.15, 0.08, k);
    const turn = r() * 6.28;
    const ring = Array.from({ length: n * 2 }, (_, i) => {
      const a = turn + (i / (n * 2)) * Math.PI * 2;
      const out = i % 2 ? 0.5 + r() * 0.2 : 0.85 + r() * 0.35;
      return [Math.cos(a) * radius * out, y - (i % 2 ? 0 : lerp(0.05, 0.02, k) * (0.6 + r())), Math.sin(a) * radius * out, i % 2 ? 0.25 : 1];
    });
    for (let i = 0; i < n * 2; i++) {
      const p = ring[i];
      const q = ring[(i + 1) % (n * 2)];
      pos.push(0, tip, 0, q[0], q[1], q[2], p[0], p[1], p[2]);
      for (const v of [[0, 1, 0], [q[0] / radius, 0.8, q[2] / radius], [p[0] / radius, 0.8, p[2] / radius]]) nor.push(v[0], v[1], v[2]);
      shade.push(0.1, q[3], p[3]);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("aShade", new Float32BufferAttribute(shade, 1));
  return g;
}

/** A fastback coupé, lofted from fourteen cross-sections. Nose points to −z. */
function coupe() {
  const z = [2.28, 2.22, 2.05, 1.7, 1.2, 0.6, 0.1, -0.4, -0.9, -1.3, -1.8, -2.1, -2.24, -2.3];
  const keys = {
    yb: [0.44, 0.32, 0.25, 0.21, 0.19, 0.18, 0.18, 0.18, 0.18, 0.19, 0.21, 0.25, 0.33, 0.42],
    ys: [0.76, 0.86, 0.9, 0.9, 0.87, 0.85, 0.84, 0.82, 0.79, 0.76, 0.71, 0.65, 0.59, 0.53],
    yr: [0.8, 0.91, 0.97, 1.08, 1.21, 1.29, 1.3, 1.23, 1.01, 0.85, 0.78, 0.7, 0.62, 0.55],
    hw: [0.72, 0.87, 0.94, 0.97, 0.95, 0.92, 0.91, 0.92, 0.94, 0.955, 0.93, 0.85, 0.72, 0.54],
    hc: [0.56, 0.66, 0.67, 0.62, 0.57, 0.55, 0.55, 0.57, 0.65, 0.73, 0.73, 0.66, 0.54, 0.4],
  };
  const curve = (v: number[]) => new CatmullRomCurve3(v.map((y, i) => new Vector3(z[i], y, 0)), false, "centripetal");
  const curves = Object.fromEntries(Object.entries(keys).map(([k, v]) => [k, curve(v)])) as Record<keyof typeof keys, CatmullRomCurve3>;
  const stations = 64;
  const half = 30;
  const pos: number[] = [];
  const glass: number[] = [];
  const index: number[] = [];
  const v = new Vector3();
  for (let j = 0; j <= stations; j++) {
    const t = j / stations;
    const at = (k: keyof typeof keys) => curves[k].getPoint(t, v).y;
    const zz = curves.yb.getPoint(t, v).x;
    const [yb, ys, yr, hw, hc] = [at("yb"), at("ys"), at("yr"), at("hw"), at("hc")];
    const section = new CatmullRomCurve3(
      [
        [0, yb], [0.7 * hw, yb], [0.94 * hw, yb + 0.07], [hw, lerp(yb, ys, 0.52)], [0.985 * hw, ys - 0.06], [0.93 * hw, ys],
        [lerp(0.93 * hw, hc, 0.55), lerp(ys, yr, 0.52)], [hc, yr - 0.035], [hc * 0.6, yr], [0, yr + 0.012],
      ].map(([x, y]) => new Vector3(x, y, 0)),
      false,
      "centripetal",
    );
    const points = Array.from({ length: half + 1 }, (_, i) => section.getPoint(i / half).clone());
    const ring = [...points, ...points.slice(1, -1).reverse().map((p) => new Vector3(-p.x, p.y, 0))];
    ring.forEach((p, i) => {
      pos.push(p.x, p.y, zz);
      const s = (i <= half ? i : 2 * half - i) / half;
      const side = s > 0.575 && s < 0.755 && zz < 1.55 && zz > -0.86;
      const screen = s > 0.8 && ((zz < -0.38 && zz > -1.04) || (zz > 0.72 && zz < 1.78));
      glass.push(side || screen ? 1 : 0);
    });
    if (j) {
      const n = ring.length;
      const a = (j - 1) * n;
      const b = j * n;
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        index.push(a + i, a + k, b + i, a + k, b + k, b + i);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("aGlass", new Float32BufferAttribute(glass, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Open-world driving game: a mountain pass at night, generated as you go. */
export const drive: RoomFactory = ({ baked, quality }) => {
  const scene = new Scene();
  scene.background = new Color(0x010101);
  const camera = new PerspectiveCamera(38, 1, 0.2, 900);

  const shared = {
    uS: { value: 940 }, uT: { value: 0 },
    uCar: { value: new Vector3() }, uFwd: { value: new Vector3(0, 0, -1) },
    uOn0: { value: new Vector3() }, uOn1: { value: new Vector3() },
    tMask: { value: baked.mask }, tRelief: { value: baked.relief },
  };
  const shader = (vertexShader: string, fragmentShader: string, extra: object = {}) =>
    new ShaderMaterial({ uniforms: shared, vertexShader: WORLD + vertexShader, fragmentShader: `uniform sampler2D tMask, tRelief;\n${WORLD}${fragmentShader}`, ...extra });

  // --- sky ----------------------------------------------------------------
  const dome = new Mesh(
    new SphereGeometry(700, 32, 20),
    shader(
      "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }",
      `varying vec3 vD; void main() {
        vec3 d = normalize(vD); float l = air(d);
        vec2 c = d.xz / (abs(d.y) + .12);
        l += smoothstep(.42, .85, fbm(c * .7 + uT * .003, 5)) * .035 * smoothstep(.0, .25, d.y);
        gl_FragColor = vec4(vec3(l), 1.);
      }`,
      { side: BackSide, depthWrite: false },
    ),
  );
  dome.frustumCulled = false;
  scene.add(dome);

  // --- ground -------------------------------------------------------------
  const ground = new Mesh(
    terrain(),
    shader(
      /* glsl */ `
      varying vec3 vP, vN; varying vec2 vU;
      void main() {
        float u = position.x, s = floor(uS / 2.) * 2. - 28. + position.z * 2.;
        float h = hill(u, s), du = .3 + abs(u) * .03;
        float hu = (hill(u + du, s) - hill(u - du, s)) / (2. * du);
        float hs = (hill(u, s + 1.) - hill(u, s - 1.)) * .5 + (roadY(s + 1.) - roadY(s - 1.)) * .5;
        float rx = (roadX(s + 1.) - roadX(s - 1.)) * .5;
        vN = normalize(vec3(-hu, 1., hs - hu * rx));
        vP = vec3(roadX(s) - roadX(uS) + u, roadY(s) - roadY(uS) + h, uS - s);
        vU = vec2(u, s);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }`,
      /* glsl */ `
      varying vec3 vP, vN; varying vec2 vU;
      void main() {
        float u = vU.x, s = vU.y, a = abs(u);
        vec2 w = vec2(roadX(s) + u, s);
        vec4 m0 = texture2D(tMask, w * .019), m1 = texture2D(tMask, w * .11);
        vec3 eye = cameraPosition - vP; float dist = length(eye); eye /= dist;
        vec2 r0 = texture2D(tRelief, w * .05).zw * 2. - 1., r1 = texture2D(tRelief, w * .012).zw * 2. - 1.;
        vec3 n = normalize(normalize(vN) + vec3(r0.x, 0., -r0.y) * .3 * smoothstep(80., 6., dist) + vec3(r1.x, 0., -r1.y) * .32 * smoothstep(5., 20., a));
        float rock = smoothstep(.3, .46, 1. - n.y + (m0.r - .5) * .4 + (m1.r - .5) * .2);
        float alb = mix(.78 * (.88 + m1.r * .16), .05 * (.5 + m1.r), rock);

        float edge = 3.75 + (m1.r - .5) * 1.3;
        float road = 1. - smoothstep(edge - .3, edge + .3, a);
        float track = smoothstep(.55, .2, abs(abs(a - 1.75) - .76));
        float snow = smoothstep(.35, .95, m1.r * .8 + m0.r * .3) * (1. - track * .92) * .2;
        snow = max(snow, smoothstep(2.7, 3.7, a + (m1.r - .5)) * .5);
        float fw = fwidth(u) + 1e-4;
        float mark = (1. - smoothstep(.065, .065 + fw, a)) * smoothstep(.5, .52, fract(s / 9.)) * min(1., .13 / fw);
        mark = max(mark, (1. - smoothstep(.055, .055 + fw, abs(a - 3.1))) * min(1., .11 / fw) * .7);
        float tar = .028 + .022 * m1.g + snow;
        tar = mix(tar, .7, mark * (.5 + .5 * m1.g) * (1. - snow));
        alb = mix(alb, tar, road);
        n = normalize(mix(n, vec3(0., 1., 0.), road * .85));

        float l = alb * light(vP, n);
        float fres = pow(1. - max(dot(n, eye), 0.), 4.);
        l += road * (1. - smoothstep(0., .3, snow)) * fres * air(reflect(-eye, n)) * .9;
        vec3 c = vP - uCar; vec3 rt = normalize(vec3(-uFwd.z, 0., uFwd.x));
        float under = smoothstep(1.25, .6, length(vec2(dot(c, rt) / 1.02, dot(c, uFwd) / 2.45)));
        l *= 1. - .9 * under * road;
        gl_FragColor = vec4(vec3(haze(l, vP)), 1.);
      }`,
    ),
  );
  ground.frustumCulled = false;
  scene.add(ground);

  // --- forest -------------------------------------------------------------
  const trees = conifer(3);
  const count = Math.round(360 * quality.density);
  trees.instanceCount = count;
  trees.setAttribute("aI", new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1));
  const forest = new Mesh(
    trees,
    shader(
      /* glsl */ `
      attribute float aI, aShade; varying vec3 vP, vN; varying float vA, vR;
      void main() {
        float gap = 430. / ${count.toFixed(1)}, k = floor((uS - 20.) / gap) + aI;
        float r1 = hh(vec2(k, 1.7)), r2 = hh(vec2(k, 5.1)), r3 = hh(vec2(k, 9.3)), r4 = hh(vec2(k, 3.3)), r5 = hh(vec2(k, 12.9));
        float s = (k + r2) * gap, side = r1 > .4 ? 1. : -1.;
        float u = side * ((side > 0. ? 11.5 : 9.) + pow(r3, 1.8) * (side > 0. ? 80. : 46.));
        float h = (4.2 + 8.5 * r4 * r4 + 1.5 * r5) * smoothstep(7., 15., distance(vec2(roadX(s) - roadX(uS) + u, uS - s), cameraPosition.xz));
        vec3 q = position * vec3(h * .92, h, h * .92);
        float c = cos(r5 * 6.28), n = sin(r5 * 6.28);
        mat2 m = mat2(c, n, -n, c);
        q.xz = m * q.xz; vN = normal; vN.xz = m * vN.xz;
        q.x += sin(uT * .9 + k) * .01 * q.y;
        vP = vec3(roadX(s) - roadX(uS) + u, roadY(s) - roadY(uS) + hill(u, s) - .25, uS - s) + q;
        vA = aShade; vR = r3;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }`,
      /* glsl */ `
      varying vec3 vP, vN; varying float vA, vR;
      void main() {
        float m = texture2D(tMask, vP.xy * .35 + vR).r;
        float alb = mix(.012, .62, smoothstep(.62, 1.05, vA * .75 + m * .5));
        gl_FragColor = vec4(vec3(haze(alb * light(vP, normalize(vN)), vP)), 1.);
      }`,
      { side: DoubleSide },
    ),
  );
  forest.frustumCulled = false;
  scene.add(forest);

  // --- cars ---------------------------------------------------------------
  const body = coupe();
  const paint = shader(
    /* glsl */ `
    attribute float aGlass; varying vec3 vP, vN; varying float vG;
    void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * normal; vG = aGlass; gl_Position = projectionMatrix * viewMatrix * p; }`,
    /* glsl */ `
    varying vec3 vP, vN; varying float vG;
    void main() {
      vec3 v = normalize(vP - cameraPosition), n = normalize(vN), r = reflect(v, n);
      float glass = smoothstep(.35, .65, vG);
      float f = mix(.07, .1, glass) + .9 * pow(1. - max(dot(n, -v), 0.), 4.);
      float sky = r.y > -.02 ? air(r) * 3.4 + smoothstep(.3, .75, fbm(r.xz / (abs(r.y) + .3) * .8, 4)) * .07 : .012;
      float l = mix(.02, .002, glass) * light(vP, n) + sky * f * 1.5 + pow(max(dot(r, MOON), 0.), 160.) * 3. * f;
      gl_FragColor = vec4(vec3(haze(l, vP)), 1.);
    }`,
  );
  const rubber = new MeshBasicMaterial({ color: 0x020202 });
  const wheel = new CylinderGeometry(0.335, 0.335, 0.24, 26).rotateZ(Math.PI / 2);
  const bar = new MeshBasicMaterial({ color: new Color().setScalar(7) });
  const lamp = new MeshBasicMaterial({ color: new Color().setScalar(26) });
  const car = (seen: boolean) => {
    const g = new Group();
    g.matrixAutoUpdate = false;
    g.add(new Mesh(body, paint));
    for (const x of [-0.79, 0.79]) for (const z of [-1.42, 1.4]) {
      const w = new Mesh(wheel, rubber);
      w.position.set(x, 0.345, z);
      g.add(w);
    }
    const tail = new Mesh(new BoxGeometry(1.46, 0.028, 0.05), bar);
    tail.position.set(0, 0.815, 2.265);
    g.add(tail);
    if (seen) for (const x of [-0.62, 0.62]) {
      const l = new Mesh(new SphereGeometry(0.075, 10, 8), lamp);
      l.position.set(x, 0.6, -2.18);
      l.scale.set(1.7, 0.6, 0.5);
      g.add(l);
    }
    scene.add(g);
    return g;
  };
  const hero = car(false);
  const traffic = [car(true), car(true)];

  const beam = new Mesh(
    new ConeGeometry(6.4, 34, 40, 1, true).translate(0, -17, 0).rotateX(Math.PI / 2),
    new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
      vertexShader: "varying vec3 vN, vV; varying float vL; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); vL = -position.z / 34.; gl_Position = projectionMatrix * m; }",
      fragmentShader: "varying vec3 vN, vV; varying float vL; void main() { float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); gl_FragColor = vec4(vec3(e * pow(1. - vL, 2.2) * smoothstep(0., .03, vL) * .085), 1.); }",
    }),
  );
  beam.position.set(0, 0.62, -2.2);
  hero.add(beam);

  // --- snowfall -----------------------------------------------------------
  const random = rng(8);
  const flakes = Math.round(1500 * quality.density);
  const snow = new BufferGeometry();
  snow.setAttribute("position", new Float32BufferAttribute(new Float32Array(flakes * 3), 3));
  snow.setAttribute("aR", new Float32BufferAttribute(Float32Array.from({ length: flakes * 4 }, random), 4));
  const px = { value: 1 };
  const snowMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...shared, uPx: px },
    vertexShader: /* glsl */ `${WORLD}
      attribute vec4 aR; uniform float uPx; varying float vL;
      void main() {
        vec3 box = vec3(44., 18., 60.), p = aR.xyz * box;
        p += vec3(uT * .9 + sin(uT * .7 + aR.w * 6.28) * .5, -uT * (1. + aR.w * .7), uS);
        vec3 c = cameraPosition + vec3(0., 2., -22.);
        p = mod(p - c + box * .5, box) + c - box * .5;
        vec4 m = viewMatrix * vec4(p, 1.);
        vL = min(light(p, vec3(0., .4, .9)) * .55 + .05, 1.6) * smoothstep(1., 4., -m.z) * smoothstep(52., 26., -m.z);
        gl_PointSize = clamp(uPx * .034 * (.5 + aR.w) / -m.z, 1., 9.);
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: "varying float vL; void main() { gl_FragColor = vec4(vec3(smoothstep(.5, .1, length(gl_PointCoord - .5)) * vL), 1.); }",
  });
  const fall = new Points(snow, snowMaterial);
  fall.frustumCulled = false;
  scene.add(fall);

  // --- driving ------------------------------------------------------------
  let s = 940;
  let u = 1.75;
  let speed = 16;
  let slide = 0;
  const f3 = new Vector3();
  const r3 = new Vector3();
  const u3 = new Vector3();
  const b3 = new Vector3();
  const look = new Vector3();
  const place = (g: Group, at: number, lane: number, turned: boolean, yaw = 0, roll = 0) => {
    f3.set(roadX(at + 1) - roadX(at - 1), roadY(at + 1) - roadY(at - 1), -2).normalize();
    if (turned) f3.multiplyScalar(-1);
    f3.applyAxisAngle(b3.set(0, 1, 0), yaw).normalize();
    r3.crossVectors(f3, u3.set(0, 1, 0)).normalize();
    u3.crossVectors(r3, f3);
    u3.addScaledVector(r3, roll).normalize();
    g.matrix.makeBasis(r3, u3, b3.copy(f3).multiplyScalar(-1));
    g.matrix.setPosition(roadX(at) - roadX(s) + lane, roadY(at) - roadY(s) + 0.01, s - at);
    g.matrixWorldNeedsUpdate = true;
    return f3;
  };

  return {
    scene,
    camera,
    grade: grade({ exposure: 1.25, white: 5, vignette: 0.42, grain: 0.06, bloom: 0.42, threshold: 0.9, ao: 0 }),
    update(f: Frame) {
      const push = f.down && f.hover ? 34 : 16;
      speed = damp(speed, push, 1.1, f.dt);
      if (!f.still) s += speed * f.dt;
      const target = 1.75 + clamp(f.px * 2.4, -4.2, 1.2);
      const before = u;
      u = damp(u, f.still ? 1.75 : target, 2.1, f.dt);
      slide = damp(slide, f.dt > 0 ? (u - before) / Math.max(f.dt, 0.008) : 0, 6, f.dt);

      shared.uS.value = s;
      shared.uT.value = f.t;
      const fwd = place(hero, s, u, false, -slide * 0.045, slide * 0.012);
      shared.uFwd.value.copy(fwd);
      shared.uCar.value.set(u, 0.01, 0);
      const heading = shared.uFwd.value;
      traffic.forEach((g, i) => {
        const gap = 400 - ((f.t * 31 + s * 0.4 + i * 238 + 120) % 440);
        const at = s + gap;
        const dir = place(g, at, -1.75, true);
        (i ? shared.uOn1 : shared.uOn0).value.set(roadX(at) - roadX(s) - 1.75 + dir.x * 2.3, roadY(at) - roadY(s) + 0.65, -gap + dir.z * 2.3);
      });

      // Starts as a wide landscape shot, ends riding close behind.
      const k = smooth(0.05, 0.95, f.pin);
      const narrow = f.w / f.h < 0.9;
      const back = lerp(17, 8.4, k);
      const up = lerp(6.6, 2.7, k);
      camera.position.set(u - heading.x * back + lerp(-1.6, -0.5, k), -heading.y * back + up, -heading.z * back);
      camera.up.set(0, 1, 0);
      look.set(u + heading.x * 16, heading.y * 16 + lerp(0.4, 1, k), heading.z * 16);
      camera.lookAt(look);
      camera.fov = narrow ? 52 : lerp(34, 42, k) + (speed - 16) * 0.35;
      camera.aspect = f.w / f.h;
      const ax = f.anchor.x + f.anchor.w / 2 - f.w / 2;
      const ay = f.anchor.y + f.anchor.h / 2 - f.h / 2;
      camera.setViewOffset(f.w, f.h, -ax, -ay, f.w, f.h);
      px.value = f.rh / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
  };
};

import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";

const geometry = new BufferGeometry();
geometry.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
geometry.setAttribute("uv", new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));

const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
const mesh = new Mesh(geometry);
mesh.frustumCulled = false;
const scene = new Scene();
scene.add(mesh);

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export function pass(fragmentShader: string, uniforms: Record<string, { value: any }>, defines: Record<string, any> = {}) {
  return new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
}

export function draw(renderer: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null) {
  mesh.material = material;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
}

/** Tileable noise shared by the baking shaders. */
export const NOISE = /* glsl */ `
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p, float per, float seed) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  float a = h21(mod(i, per) + seed), b = h21(mod(i + vec2(1., 0.), per) + seed);
  float c = h21(mod(i + vec2(0., 1.), per) + seed), d = h21(mod(i + vec2(1., 1.), per) + seed);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 uv, float per, int oct, float gain) {
  float s = 0., a = .5, n = 0.;
  for (int i = 0; i < 10; i++) {
    if (i >= oct) break;
    s += a * vn(uv * per, per, float(i) * 31.7);
    n += a; a *= gain; per *= 2.;
  }
  return s / n;
}
float ridged(vec2 uv, float per, int oct) {
  float s = 0., a = .5, n = 0.;
  for (int i = 0; i < 8; i++) {
    if (i >= oct) break;
    float r = 1. - abs(2. * vn(uv * per, per, float(i) * 17.3 + 5.) - 1.);
    s += a * r * r; n += a; a *= .5; per *= 2.;
  }
  return s / n;
}
float pits(vec2 uv, float n, float rad, float prob) {
  vec2 p = uv * n, i = floor(p), f = fract(p);
  float m = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(y)), id = mod(i + c, n);
    if (h21(id + 7.7) > prob) continue;
    vec2 o = vec2(h21(id + 1.3), h21(id + 9.1));
    float R = rad * (.25 + .75 * h21(id + 3.9));
    m = max(m, smoothstep(R, R * .5, length(c + o - f)));
  }
  return m;
}
`;

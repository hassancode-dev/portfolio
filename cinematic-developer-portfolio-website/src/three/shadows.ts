import { ShaderChunk } from "three";

let patched = false;

/**
 * Contact-hardening shadows: crisp where things touch, soft where they don't.
 * `light.shadow.radius` is the light's apparent size (penumbra in shadow-map
 * units per unit of depth). A negative radius means a fixed blur in texels.
 * `light.shadow.intensity` just below 1 marks an enclosed room: anything
 * outside the shadow camera is dark instead of lit.
 */
export function patchShadows(search: number, taps: number) {
  if (patched) return;
  patched = true;
  const chunk = ShaderChunk.shadowmap_pars_fragment;
  const fn = chunk.indexOf("float getShadow( sampler2D shadowMap");
  const start = chunk.indexOf("#if defined( SHADOWMAP_TYPE_PCF )", fn);
  const end = chunk.indexOf("return mix( 1.0, shadow, shadowIntensity );", fn);
  if (fn < 0 || start < 0 || end < 0) return;

  const helpers = /* glsl */ `
  float shIgn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  vec2 shVogel(int i, int n, float phi) {
    float r = sqrt((float(i) + .5) / float(n)), a = float(i) * 2.39996323 + phi;
    return r * vec2(cos(a), sin(a));
  }
  `;
  const body = /* glsl */ `
    float phi = shIgn(gl_FragCoord.xy) * 6.2831853;
    float texel = 1. / shadowMapSize.x;
    float spread = -shadowRadius * texel;
    // Follow the receiving surface, so wide filters never shadow the face they fall on.
    vec3 sx = dFdx(shadowCoord.xyz), sy = dFdy(shadowCoord.xyz);
    float det = sx.x * sy.y - sx.y * sy.x;
    vec2 slope = abs(det) > 1e-14 ? vec2(sy.y * sx.z - sx.y * sy.z, sx.x * sy.z - sy.x * sx.z) / det : vec2(0.);
    slope = clamp(slope, vec2(-4.), vec2(4.));
    if (shadowRadius > 0.) {
      float reach = clamp(shadowRadius * .35, texel * 2., .03);
      float zb = 0., hits = 0.;
      for (int i = 0; i < ${search}; i++) {
        vec2 o = shVogel(i, ${search}, phi) * reach;
        float d = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o));
        float b = step(d, shadowCoord.z + min(dot(slope, o), 0.));
        zb += d * b; hits += b;
      }
      if (hits < .5) return 1.;
      spread = clamp((shadowCoord.z - zb / hits) * shadowRadius, texel * 1.2, .03);
    }
    float acc = 0.;
    for (int i = 0; i < ${taps}; i++) {
      vec2 o = shVogel(i, ${taps}, phi) * spread;
      acc += texture2DCompare(shadowMap, shadowCoord.xy + o, shadowCoord.z + min(dot(slope, o), 0.));
    }
    shadow = acc / float(${taps});
  } else if (shadowIntensity < .9995) {
    shadow = 0.;
  }
  `;
  ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, fn) + helpers + chunk.slice(fn, start) + body + chunk.slice(end);
}

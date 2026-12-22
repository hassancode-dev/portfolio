import { BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, type IUniform } from "three";
import type { Baked } from "./types";

export interface MineralOptions {
  /** Base reflectance, 0..1 linear. */
  tone?: number;
  /** Darkest and lightest multiplier across the cloud mask. */
  contrast?: [number, number];
  grain?: number;
  pits?: number;
  rough?: [number, number];
  metal?: number;
  /** Texture tiles per metre. */
  scale?: number;
  bump?: number;
  /** 0 uses fine relief, 1 uses rock relief. */
  rock?: number;
  world?: boolean;
  env?: number;
  seeded?: boolean;
  uniforms?: Record<string, IUniform>;
  /** GLSL hooks. In scope: vMp (metres), vMn, mW, mk (mask), alb, rgh, mtl, grad. */
  pars?: string;
  surface?: string;
  finish?: string;
  vertexPars?: string;
  vertex?: string;
}

/**
 * One stone shader for everything solid. Projects the baked masks from three
 * sides in metres, so any shape at any size gets the right texture density
 * without needing UVs.
 */
export function mineral(baked: Baked, o: MineralOptions = {}) {
  const m = new MeshStandardMaterial({ color: new Color().setScalar(o.tone ?? 0.5), envMapIntensity: o.env ?? 1 });
  const uniforms: Record<string, IUniform> = {
    tMask: { value: baked.mask },
    tRelief: { value: baked.relief },
    uAlb: { value: o.contrast ?? [0.8, 1.1] },
    uRgh: { value: o.rough ?? [0.6, 0.9] },
    uMin: { value: [o.scale ?? 0.35, o.bump ?? 0.4, o.rock ?? 0, o.metal ?? 0] },
    uTex: { value: [o.grain ?? 0.25, o.pits ?? 0.4] },
    ...o.uniforms,
  };
  m.userData.uniforms = uniforms;
  const defines = `${o.world ? "#define MINERAL_WORLD\n" : ""}${o.seeded ? "#define MINERAL_SEED\n" : ""}`;

  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader =
      defines +
      s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vMp; varying vec3 vMn; varying mat3 vMm;
          #ifdef MINERAL_SEED
          attribute vec3 aSeed;
          #endif
          ${o.vertexPars ?? ""}`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          {
            vec3 mPos = position, mNor = normal;
            ${o.vertex ?? ""}
            mat4 mM = modelMatrix;
            #ifdef USE_INSTANCING
              mM = modelMatrix * instanceMatrix;
            #endif
            vec3 mS = vec3(length(mM[0].xyz), length(mM[1].xyz), length(mM[2].xyz)) + 1e-5;
            mat3 mR = mat3(mM[0].xyz / mS.x, mM[1].xyz / mS.y, mM[2].xyz / mS.z);
            #ifdef MINERAL_WORLD
              vMp = (mM * vec4(mPos, 1.)).xyz; vMn = mR * normalize(mNor / mS); vMm = mat3(viewMatrix);
            #else
              vMp = mPos * mS; vMn = normalize(mNor / mS); vMm = mat3(viewMatrix) * mR;
              #ifdef USE_INSTANCING
                float mI = float(gl_InstanceID);
                vMp += fract(sin(vec3(mI * 12.99, mI * 78.23, mI * 37.72)) * 4375.85) * 7.;
              #endif
              #ifdef MINERAL_SEED
                vMp += aSeed;
              #endif
            #endif
          }`,
        );

    s.fragmentShader =
      defines +
      s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vMp; varying vec3 vMn; varying mat3 vMm;
          uniform sampler2D tMask, tRelief;
          uniform vec2 uAlb, uRgh, uTex; uniform vec4 uMin;
          vec4 tri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }
          vec3 triGrad(vec3 p, vec3 w, float rock) {
            vec4 a = texture2D(tRelief, p.zy) * 2. - 1., b = texture2D(tRelief, p.xz) * 2. - 1., c = texture2D(tRelief, p.xy) * 2. - 1.;
            vec2 x = mix(a.xy, a.zw, rock), y = mix(b.xy, b.zw, rock), z = mix(c.xy, c.zw, rock);
            return vec3(0., x.y, x.x) * w.x + vec3(y.x, 0., y.y) * w.y + vec3(z.x, z.y, 0.) * w.z;
          }
          ${o.pars ?? ""}`,
        )
        .replace(
          "#include <map_fragment>",
          `vec3 mN = normalize(vMn);
          vec3 mW = pow(abs(mN), vec3(6.)); mW /= mW.x + mW.y + mW.z;
          vec4 mk = tri(tMask, vMp * uMin.x, mW);
          float alb = mix(uAlb.x, uAlb.y, mk.r) * mix(1., .6 + mk.g * .8, uTex.x) * (1. - mk.b * uTex.y);
          float rgh = mix(uRgh.x, uRgh.y, mk.g * .5 + mk.r * .5);
          float mtl = uMin.w;
          vec3 grad = triGrad(vMp * uMin.x, mW, uMin.z) * uMin.y;
          ${o.surface ?? ""}
          diffuseColor.rgb *= alb;`,
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(rgh, .03, 1.);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mtl;")
        .replace("#include <normal_fragment_maps>", "normal = normalize(vMm * normalize(mN + grad)) * faceDirection;")
        .replace("#include <fog_fragment>", `${o.finish ?? ""}\n#include <fog_fragment>`);
  };
  m.customProgramCacheKey = () =>
    ["mineral", defines, o.pars, o.surface, o.finish, o.vertex, o.vertexPars].join("|");
  return m;
}

/** Shift a mesh's texture so neighbours never share a pattern. */
export function seeded<T extends BufferGeometry>(geometry: T, random: () => number): T {
  const s = [random() * 9, random() * 9, random() * 9];
  const n = geometry.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(s, i * 3);
  geometry.setAttribute("aSeed", new Float32BufferAttribute(a, 3));
  return geometry;
}

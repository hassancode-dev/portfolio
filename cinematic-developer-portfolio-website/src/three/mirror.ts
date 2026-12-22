import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Object3D,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { mineral } from "./materials";
import type { Baked } from "./types";

const x = new Vector3();
const y = new Vector3();
const z = new Vector3();
const p = new Vector3();

/**
 * A horizontal mirror. Renders the scene from below the floor; the floor
 * material samples the result in screen space with x flipped.
 */
export class Mirror {
  readonly target = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
  });
  private cam = new PerspectiveCamera();
  private primed = false;

  constructor(
    private level = 0,
    private scale = 0.5,
  ) {
    this.cam.matrixAutoUpdate = false;
    this.cam.matrixWorldAutoUpdate = false;
  }

  render(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, w: number, h: number, hide: Object3D[]) {
    const tw = Math.max(2, Math.round(w * this.scale));
    const th = Math.max(2, Math.round(h * this.scale));
    if (this.target.width !== tw || this.target.height !== th) this.target.setSize(tw, th);

    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(x, y, z);
    p.setFromMatrixPosition(camera.matrixWorld);
    y.y *= -1;
    z.y *= -1;
    x.crossVectors(y, z).normalize();
    this.cam.matrixWorld.makeBasis(x, y, z).setPosition(p.x, 2 * this.level - p.y, p.z);
    this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert();
    this.cam.projectionMatrix.copy(camera.projectionMatrix);
    this.cam.projectionMatrix.elements[8] *= -1;
    this.cam.projectionMatrixInverse.copy(new Matrix4().copy(this.cam.projectionMatrix).invert());

    const shown = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    const auto = renderer.shadowMap.autoUpdate;
    if (this.primed) renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, this.cam);
    renderer.shadowMap.autoUpdate = auto;
    hide.forEach((o, i) => (o.visible = shown[i]));
    this.primed = true;
  }
}

/** GLSL for a floor that uses a Mirror. Expects tMirror, uRes, uGloss in uniforms. */
export const MIRROR_PARS = /* glsl */ `
uniform sampler2D tMirror; uniform vec2 uRes; uniform vec4 uGloss;
vec3 mirrored(vec2 wobble, float blur, float stretch) {
  vec2 uv = gl_FragCoord.xy / uRes; uv.x = 1. - uv.x;
  uv += wobble;
  vec3 sum = vec3(0.); float n = 0.;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  for (int i = -3; i <= 3; i++) {
    float k = (float(i) + jit) / 3.5, w = exp(-k * k * 2.);
    sum += textureLod(tMirror, uv + vec2(k * .25 * stretch, k * stretch), blur).rgb * w; n += w;
  }
  return sum / n;
}
`;

interface GlossOptions {
  tone: number;
  strength: number;
  /** How far surface relief bends the reflection. */
  wobble: number;
  blur: number;
  stretch: number;
  /** Base, gain and power of the grazing-angle curve. */
  fresnel: [number, number, number];
  /** White floors stay clean; dark floors get a little texture. */
  bright?: boolean;
}

/** A polished floor lit by the room and mixed with its own reflection. */
export function glossFloor(baked: Baked, mirror: Mirror, o: GlossOptions) {
  const res = { value: [1, 1] };
  const material = mineral(baked, {
    tone: o.tone,
    contrast: o.bright ? [0.97, 1.02] : [0.6, 1.3],
    grain: o.bright ? 0.03 : 0.35,
    pits: o.bright ? 0 : 0.2,
    rough: o.bright ? [0.8, 0.95] : [0.4, 0.7],
    scale: 0.2,
    bump: 0.16,
    world: true,
    env: o.bright ? 0.7 : 0.25,
    uniforms: {
      tMirror: { value: mirror.target.texture },
      uRes: res,
      uGloss: { value: [o.strength, o.wobble, o.blur, o.stretch] },
      uFres: { value: o.fresnel },
    },
    pars: `${MIRROR_PARS}\nuniform vec3 uFres;`,
    finish: /* glsl */ `
      float ndv = clamp(dot(vMm * vec3(0., 1., 0.), normalize(vViewPosition)), 0., 1.);
      float fres = clamp((uFres.x + uFres.y * pow(1. - ndv, uFres.z)) * uGloss.x, 0., 1.);
      gl_FragColor.rgb = gl_FragColor.rgb * (1. - fres) + min(mirrored(grad.xz * uGloss.y, uGloss.z, uGloss.w), vec3(7.)) * fres;`,
  });
  return { material, res };
}

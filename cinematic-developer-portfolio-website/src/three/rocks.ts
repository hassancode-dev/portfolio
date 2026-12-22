import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { fbm3, rng } from "./util";

/** A stone. `chips` > 0 knocks flat faces off it, like crushed rock. */
export function boulder(seed: number, detail: number, size: [number, number, number], lumps = 0.3, chips = 0) {
  const random = rng(seed * 977 + 13);
  let g: BufferGeometry = new IcosahedronGeometry(1, detail);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  const planes = Array.from({ length: chips }, () => {
    const a = random() * Math.PI * 2;
    const y = random() * 2 - 1;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r, 0.55 + random() * 0.3] as const;
  });
  const p = g.attributes.position;
  const s = seed * 7.13;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    let r = 1 + (fbm3(x * 1.2 + s, y * 1.2 + s, z * 1.2, 3) - 0.5) * lumps * 2 + (fbm3(x * 3.4, y * 3.4 + s, z * 3.4 + s, 3) - 0.5) * lumps * 0.28;
    for (const [a, b, c, d] of planes) {
      const along = (x * a + y * b + z * c) * r;
      if (along > d) r *= d / along;
    }
    p.setXYZ(i, x * r * size[0], y * r * size[1], z * r * size[2]);
  }
  g.computeVertexNormals();
  return g;
}

export interface Cut {
  /** Position along the core, and the tilt of the break. */
  x: number;
  ty: number;
  tz: number;
  seed: number;
}

/** A piece of a drilled core between two breaks. Neighbours share a cut, so they fit. */
export function shard(a: Cut, b: Cut, radius: number, rough: number, radial = 56, along = 14) {
  const cut = (c: Cut, y: number, z: number) => c.x + c.ty * y + c.tz * z + (fbm3(y * 4 + c.seed, z * 4, c.seed, 4) - 0.5) * rough;
  const position: number[] = [];
  const index: number[] = [];
  const ring = (x: (y: number, z: number) => number, r: number, wobble: boolean) => {
    const start = position.length / 3;
    for (let i = 0; i <= radial; i++) {
      const t = ((i % radial) / radial) * Math.PI * 2;
      let y = Math.cos(t) * r;
      let z = Math.sin(t) * r;
      const px = x(y, z);
      if (wobble) {
        const k = 1 + (fbm3(px * 2.2, y * 2.6 + 9, z * 2.6, 4) - 0.5) * rough * 0.5;
        y *= k;
        z *= k;
      }
      position.push(px, y, z);
    }
    return start;
  };
  const stitch = (p: number, q: number, flip = false) => {
    for (let i = 0; i < radial; i++) {
      const v = [p + i, q + i, q + i + 1, p + i, q + i + 1, p + i + 1];
      index.push(...(flip ? [v[0], v[2], v[1], v[3], v[5], v[4]] : v));
    }
  };
  let last = -1;
  for (let j = 0; j <= along; j++) {
    const u = j / along;
    const row = ring((y, z) => cut(a, y, z) * (1 - u) + cut(b, y, z) * u, radius, true);
    if (last >= 0) stitch(last, row);
    last = row;
  }
  for (const [c, flip] of [[a, true], [b, false]] as const) {
    let inner = -1;
    for (let k = 9; k >= 0; k--) {
      const row = ring((y, z) => cut(c, y, z), radius * Math.max(0.001, k / 9), k === 9);
      if (inner >= 0) stitch(inner, row, flip);
      inner = row;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

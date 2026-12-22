/**
 * The slab alphabet. Every letter is built from a handful of stone slabs.
 * The same data draws the flat logotype (SVG) and the hanging sculpture (3D),
 * which is why one can turn into the other.
 */
export interface Slab {
  /** Centre, in glyph units. y points up. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Counter-clockwise rotation in radians. */
  r: number;
}

export interface Layout {
  w: number;
  h: number;
  slabs: Slab[];
}

interface Glyph {
  w: number;
  slabs: Slab[];
}

const H = 7;
const POST = 1.25;
const BAR = 1.15;
const GAP = 0.09;
const MID = (H - BAR) / 2;

const box = (x: number, y: number, w: number, h: number): Slab => ({ x: x + w / 2, y: y + h / 2, w, h, r: 0 });

/** A slab of thickness t leaning inside a w × h box. dir 1 leans right, -1 leans left. */
function lean(x: number, y: number, w: number, h: number, t: number, dir: 1 | -1): Slab {
  let lo = 0;
  let hi = Math.PI / 2 - 0.05;
  for (let i = 0; i < 40; i++) {
    const a = (lo + hi) / 2;
    if ((h - t * Math.sin(a)) * Math.tan(a) + t * Math.cos(a) < w) lo = a;
    else hi = a;
  }
  const length = (h - t * Math.sin(lo)) / Math.cos(lo);
  return { x: x + w / 2, y: y + h / 2, w: t, h: length, r: -dir * lo };
}

const portal = (w: number): Slab[] => [
  box(0, 0, POST, H - BAR - GAP),
  box(w - POST, 0, POST, H - BAR - GAP),
  box(0, H - BAR, w, BAR),
];

const GLYPHS: Record<string, Glyph> = {
  H: {
    w: 4.7,
    slabs: [box(0, 0, POST, H), box(4.7 - POST, 0, POST, H), box(POST + GAP, MID, 4.7 - 2 * (POST + GAP), BAR)],
  },
  A: { w: 4.7, slabs: [...portal(4.7), box(POST + GAP, 2.3, 4.7 - 2 * (POST + GAP), BAR)] },
  S: {
    w: 4.5,
    slabs: [
      box(0, H - BAR, 4.5, BAR),
      box(0, MID, 4.5, BAR),
      box(0, 0, 4.5, BAR),
      box(0, MID + BAR + GAP, POST, MID - BAR - 2 * GAP),
      box(4.5 - POST, BAR + GAP, POST, MID - BAR - 2 * GAP),
    ],
  },
  N: { w: 5, slabs: [box(0, 0, POST, H), box(5 - POST, 0, POST, H), lean(0, 0, 5, H, 1.3, -1)] },
  L: { w: 3.9, slabs: [box(0, 0, POST, H), box(POST + GAP, 0, 3.9 - POST - GAP, BAR)] },
  E: {
    w: 4.1,
    slabs: [
      box(0, 0, POST, H),
      box(POST + GAP, H - BAR, 4.1 - POST - GAP, BAR),
      box(POST + GAP, MID, 3.6 - POST - GAP, BAR),
      box(POST + GAP, 0, 4.1 - POST - GAP, BAR),
    ],
  },
  T: { w: 4.7, slabs: [box(0, H - BAR, 4.7, BAR), box((4.7 - POST) / 2, 0, POST, H - BAR - GAP)] },
  K: {
    w: 4.8,
    slabs: [box(0, 0, POST, H), lean(POST * 0.7, 2.6, 4.8 - POST * 0.7, H - 2.6, 1.2, 1), lean(POST * 1.1, 0, 4.8 - POST * 1.1, 4, 1.2, -1)],
  },
  "'": { w: 1, slabs: [box(0, H - 1.9, 1, 1.9)] },
};

export function layout(lines: string[], tracking = 0.8, leading = 1.5): Layout {
  const widths = lines.map((line) => [...line].reduce((sum, c) => sum + GLYPHS[c].w + tracking, -tracking));
  const w = Math.max(...widths);
  const h = lines.length * H + (lines.length - 1) * leading;
  const slabs: Slab[] = [];
  lines.forEach((line, row) => {
    let x = 0;
    const y = (lines.length - 1 - row) * (H + leading);
    for (const c of line) {
      const g = GLYPHS[c];
      for (const s of g.slabs) slabs.push({ ...s, x: s.x + x, y: s.y + y });
      x += g.w + tracking;
    }
  });
  return { w, h, slabs };
}

export const WORDMARK = layout(["HASSAN"]);
export const LETS_TALK = layout(["LET'S", "TALK"]);

/** Corner points of a slab as an SVG points string (y flipped). */
export function slabPoints(s: Slab, height: number): string {
  const c = Math.cos(s.r);
  const n = Math.sin(s.r);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
    .map(([a, b]) => {
      const x = (a * s.w) / 2;
      const y = (b * s.h) / 2;
      return `${(s.x + x * c - y * n).toFixed(3)},${(height - (s.y + x * n + y * c)).toFixed(3)}`;
    })
    .join(" ");
}

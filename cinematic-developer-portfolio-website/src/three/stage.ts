import { NoToneMapping, PCFShadowMap, WebGLRenderer } from "three";
import { envMaps } from "./env";
import { Post } from "./post";
import { rooms, type RoomName } from "./rooms";
import { patchShadows } from "./shadows";
import { bakeTextures } from "./textures";
import type { Ctx, Frame, Quality, Rect, Room } from "./types";
import { clamp, damp } from "./util";

export interface SlotDef {
  /** The full-height section. */
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  anchor: HTMLElement | null | (() => HTMLElement | null);
  room: RoomName;
  view: string;
  onLive?: () => void;
}

interface Slot extends SlotDef {
  ctx2d: CanvasRenderingContext2D | null;
  live: boolean;
  /** Last drawn state, used when continuous motion is off. */
  key: string;
}

interface Entry {
  room: Room | null;
  building: boolean;
  failed: boolean;
}

function pickQuality(): Quality {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  if (coarse || cores <= 4 || memory <= 4) {
    return { samples: 4, maxDpr: 1.5, ao: !coarse, beams: 10, shadow: 1024, taps: 9, search: 6, density: 0.6, texture: 512 };
  }
  return { samples: 4, maxDpr: 1.5, ao: true, beams: 18, shadow: 2048, taps: 16, search: 8, density: 1, texture: 1024 };
}

/**
 * One WebGL renderer for the whole page. Each section owns a plain 2D canvas;
 * the renderer draws only the rows that are on screen and copies them across.
 * Pictures therefore scroll with the page and never drift from the text.
 */
export class Stage {
  private renderer: WebGLRenderer;
  private post: Post;
  private quality: Quality;
  private ctx: Omit<Ctx, "state">;
  private slots: Slot[] = [];
  private entries = new Map<RoomName, Entry>();
  private states: Map<string, Record<string, any>>;

  private w = 0;
  private h = 0;
  private dpr = 1;
  private scale = 1;
  private raf = 0;
  private last = 0;
  private time = 0;
  private busy = false;
  private slow = 0;
  private fast = 0;
  private lastStill = 0;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0, cx: -1, cy: -1, moved: -10, down: false, present: false };
  still: boolean;

  constructor(opts: { reduced: boolean; states: Map<string, Record<string, any>>; quality?: Partial<Quality> }) {
    this.still = opts.reduced;
    this.states = opts.states;
    this.quality = { ...pickQuality(), ...opts.quality };
    patchShadows(this.quality.search, this.quality.taps);

    const canvas = document.createElement("canvas");
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.post = new Post(this.renderer, this.quality);
    this.ctx = {
      renderer: this.renderer,
      quality: this.quality,
      baked: bakeTextures(this.renderer, this.quality.texture),
      env: envMaps(this.renderer),
    };

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.raf);
      this.slots.forEach((s) => delete s.canvas.dataset.live);
      document.documentElement.dataset.gl = "none";
    });
    addEventListener("pointermove", this.onPointer, { passive: true });
    addEventListener("pointerdown", this.onPointer, { passive: true });
    addEventListener("pointerup", this.onUp, { passive: true });
    addEventListener("pointercancel", this.onUp, { passive: true });
    document.addEventListener("pointerleave", () => (this.pointer.present = false));
    document.addEventListener("visibilitychange", () => (document.hidden ? cancelAnimationFrame(this.raf) : this.start()));
    this.start();
  }

  setReduced(reduced: boolean) {
    this.still = reduced;
    this.slots.forEach((s) => (s.key = ""));
  }

  private start() {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private onPointer = (e: PointerEvent) => {
    const p = this.pointer;
    p.cx = e.clientX;
    p.cy = e.clientY;
    p.tx = (e.clientX / innerWidth) * 2 - 1;
    p.ty = (e.clientY / innerHeight) * 2 - 1;
    p.moved = this.time;
    p.present = true;
    if (e.type === "pointerdown") p.down = true;
  };

  private onUp = (e: PointerEvent) => {
    this.pointer.down = false;
    if (e.pointerType !== "mouse") this.pointer.present = false;
  };

  add(def: SlotDef) {
    const slot: Slot = { ...def, ctx2d: null, live: false, key: "" };
    this.slots.push(slot);
    return () => {
      this.slots = this.slots.filter((s) => s !== slot);
    };
  }

  private state(name: string) {
    let s = this.states.get(name);
    if (!s) this.states.set(name, (s = {}));
    return s;
  }

  private resize(w: number, h: number) {
    // Cap the backing store so very tall viewports (print, captures) stay sane.
    const dpr = Math.min(devicePixelRatio || 1, this.quality.maxDpr, 2600 / Math.max(w, h)) * this.scale;
    if (w === this.w && h === this.h && Math.abs(dpr - this.dpr) < 0.01) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    const rw = Math.max(2, Math.round(w * dpr));
    const rh = Math.max(2, Math.round(h * dpr));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(rw, rh, false);
    this.post.resize(rw, rh);
    this.slots.forEach((s) => (s.key = ""));
  }

  private async build(name: RoomName) {
    const entry: Entry = { room: null, building: true, failed: false };
    this.entries.set(name, entry);
    this.busy = true;
    try {
      const room = rooms[name]({ ...this.ctx, state: this.state(name) });
      room.update(this.dummyFrame());
      this.renderer.setRenderTarget(this.post.hdr);
      await this.renderer.compileAsync(room.scene, room.camera);
      entry.room = room;
    } catch (error) {
      entry.failed = true;
      if (import.meta.env.DEV) console.error(name, error);
    }
    entry.building = false;
    this.busy = false;
    return entry.room;
  }

  private dummyFrame(over: Partial<Frame> = {}): Frame {
    const w = this.w || 1200;
    const h = this.h || 800;
    return {
      t: 4, dt: 0.016, w, h, rw: Math.round(w * this.dpr), rh: Math.round(h * this.dpr),
      enter: 1, pin: 0, leave: 0, anchor: { x: w * 0.1, y: h * 0.1, w: w * 0.8, h: h * 0.8 },
      px: 0, py: 0, cx: -1, cy: -1, hover: false, down: false, view: "", still: this.still, ...over,
    };
  }

  private frameFor(slot: Slot, dt: number): { frame: Frame; top: number; rows: number } | null {
    const vh = innerHeight;
    const host = slot.host.getBoundingClientRect();
    const c = slot.canvas.getBoundingClientRect();
    const top = Math.max(0, -c.top);
    const bottom = Math.min(c.height, vh - c.top);
    if (bottom - top < 2 || !c.width) return null;
    const anchorEl = typeof slot.anchor === "function" ? slot.anchor() : slot.anchor;
    const a = anchorEl?.getBoundingClientRect();
    const anchor: Rect = a
      ? { x: a.left - c.left, y: a.top - c.top, w: a.width, h: a.height }
      : { x: 0, y: 0, w: c.width, h: c.height };
    const p = this.pointer;
    const frame = this.dummyFrame({
      t: this.still ? 4 : this.time, dt, w: this.w, h: this.h,
      enter: clamp((vh - host.top) / vh),
      pin: clamp(-host.top / Math.max(1, host.height - c.height)),
      leave: clamp(1 - host.bottom / vh),
      anchor, px: p.x, py: p.y, cx: p.cx - c.left, cy: p.cy - c.top,
      hover: p.present && p.cy >= c.top && p.cy <= c.bottom,
      down: p.down, view: slot.view,
    });
    return { frame, top, rows: bottom - top };
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const gap = now - this.last;
    const dt = Math.min(0.05, gap / 1000);
    this.last = now;
    this.time += dt;

    const p = this.pointer;
    // At rest the pointer eases home, so the sculpture comes back together.
    const rest = !p.present || this.time - p.moved > 1.8;
    p.x = damp(p.x, rest ? 0 : p.tx, rest ? 1.6 : 4, dt);
    p.y = damp(p.y, rest ? 0 : p.ty, rest ? 1.6 : 4, dt);

    const vh = innerHeight;
    const near: Slot[] = [];
    for (const s of this.slots) {
      const r = s.host.getBoundingClientRect();
      if (r.top < vh * 1.8 && r.bottom > -vh * 0.8) near.push(s);
    }
    if (!near.length) return;
    const c = near[0].canvas;
    if (c.clientWidth) this.resize(c.clientWidth, c.clientHeight);

    if (!this.busy) {
      const next = near.find((s) => !this.entries.has(s.room));
      if (next) void this.build(next.room);
    }

    let drew = false;
    for (const s of near) {
      const room = this.entries.get(s.room)?.room;
      if (!room) continue;
      const f = this.frameFor(s, dt);
      if (!f) continue;
      drew = this.paint(s, room, f.frame, f.top, f.rows, now) || drew;
    }
    if (drew && !this.still) this.adapt(gap);
  };

  private paint(s: Slot, room: Room, f: Frame, top: number, rows: number, now: number) {
    if (this.still) {
      // One picture per meaningful change, never a continuous loop.
      const key = `${this.dpr}|${Math.round(f.pin * 60)}|${Math.round(f.enter * 4)}|${this.state(s.room).version ?? 0}|${Math.round(f.anchor.y / 40)}|${Math.round(f.px * 8)}|${Math.round(f.py * 8)}|${f.down ? 1 : 0}`;
      if (key === s.key || (s.live && now - this.lastStill < 180)) return false;
      s.key = key;
      f.dt = 5;
      this.lastStill = now;
    }
    if (!s.ctx2d) s.ctx2d = s.canvas.getContext("2d", { alpha: false });
    if (!s.ctx2d) return false;
    const { width, height } = this.renderer.domElement;
    if (s.canvas.width !== width || s.canvas.height !== height) {
      s.canvas.width = width;
      s.canvas.height = height;
      s.live = s.live && false;
    }
    const full = this.still || !s.live;
    const y = full ? 0 : Math.floor(top * this.dpr);
    const n = full ? height : Math.min(height - y, Math.ceil(rows * this.dpr) + 1);

    room.update(f);
    room.before?.(this.renderer, f);
    this.post.render(room, y, n, this.still ? 1 : Math.floor(this.time * 24) % 97);
    s.ctx2d.drawImage(this.renderer.domElement, 0, y, width, n, 0, y, width, n);
    if (!s.live) {
      s.live = true;
      s.canvas.dataset.live = "";
      s.onLive?.();
    }
    return true;
  }

  /** Trades resolution for smoothness, then drops effects, then stops looping. */
  private adapt(gap: number) {
    if (gap > 250) {
      // Ignore a one-off shader-compile stall; sustained trouble drops the
      // resolution first, then the effects, and only finally the motion.
      this.slow += 2;
      if (this.slow > 20) {
        this.scale = Math.min(this.scale, 0.55);
        this.post.effects = false;
        this.still = true;
      } else if (this.slow > 8) {
        this.scale = Math.min(this.scale, 0.68);
        this.post.effects = false;
      }
    } else if (gap > 24) this.slow++;
    else this.fast++;
    const n = this.slow + this.fast;
    if (n < 45) return;
    const share = this.slow / n;
    if (share > 0.5) {
      if (this.scale > 0.62) this.scale *= 0.84;
      else if (this.post.effects) this.post.effects = false;
    } else if (share < 0.04 && this.scale < 1 && this.post.effects) {
      this.scale = Math.min(1, this.scale * 1.06);
    }
    this.slow = this.fast = 0;
  }

  /** Dev only: render one room at an exact moment and return a PNG. */
  async snapshot(name: RoomName, over: Partial<Frame> & { w: number; h: number; steps?: number; set?: Record<string, any>; type?: string }) {
    cancelAnimationFrame(this.raf);
    this.dpr = 1;
    this.w = over.w;
    this.h = over.h;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(over.w, over.h, false);
    this.post.resize(over.w, over.h);
    Object.assign(this.state(name), over.set);
    const room = this.entries.get(name)?.room ?? (await this.build(name));
    if (!room) return "";
    const f = this.dummyFrame({ ...over, still: false });
    const steps = over.steps ?? 90;
    for (let i = 0; i < steps; i++) room.update({ ...f, dt: 1 / 30, t: f.t - (steps - i) / 30 });
    room.update({ ...f, dt: 1 / 30 });
    room.before?.(this.renderer, f);
    this.post.render(room, 0, over.h, 3);
    return this.renderer.domElement.toDataURL("image/png");
  }
}

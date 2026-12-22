import type { RoomName } from "./rooms";

interface Pending {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  anchor: (() => HTMLElement | null) | null;
  room: RoomName;
  view: string;
  onLive?: () => void;
  off?: () => void;
  cancelled?: boolean;
}

let stagePromise: Promise<import("./stage").Stage> | null = null;
const slots = new Set<Pending>();
const root = globalThis as Record<string, any>;
const states: Map<string, Record<string, any>> = root.__hassanStates ?? new Map();
root.__hassanStates = states;

export function roomState(room: RoomName): Record<string, any> {
  let state = states.get(room);
  if (!state) states.set(room, (state = {}));
  return state;
}

export function touch(room: RoomName) {
  const state = roomState(room);
  state.version = (state.version ?? 0) + 1;
}

function connect(p: Pending) {
  const run = async () => {
    if (!stagePromise) {
      stagePromise = import("./stage").then(({ Stage }) => {
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const stage = new Stage({ reduced, states });
        root.__stage = stage;
        return stage;
      });
    }
    const stage = await stagePromise;
    if (p.cancelled) return;
    p.off = stage.add({ host: p.host, canvas: p.canvas, anchor: p.anchor, room: p.room, view: p.view, onLive: p.onLive });
  };
  void run();
}

export function registerScene(p: Pending) {
  slots.add(p);
  connect(p);
  return () => {
    p.cancelled = true;
    p.off?.();
    slots.delete(p);
  };
}

export function setStageReduced(reduced: boolean) {
  const stage = (globalThis as Record<string, any>).__stage as import("./stage").Stage | undefined;
  stage?.setReduced(reduced);
}

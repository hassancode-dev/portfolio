import { useEffect, useState, type RefObject } from "react";

export type ReducedMotion = boolean;

export function useReducedMotion(): ReducedMotion {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false,
  );
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** Writes a 0..1 progress value as a CSS custom property without re-rendering. */
export function useScrollVar(ref: RefObject<HTMLElement | null>, name = "--p", mode: "travel" | "pin" = "pin") {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p =
        mode === "pin"
          ? Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)))
          : Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      el.style.setProperty(name, p.toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref, name, mode]);
}

/** Reports which stage of a pinned sequence is active. */
export function useStage(ref: RefObject<HTMLElement | null>, count: number, onChange: (index: number) => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last = -1;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      const index = Math.min(count - 1, Math.floor(p * count * 0.999));
      if (index !== last) {
        last = index;
        onChange(index);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
    // The callback reads refs; re-binding on every render would fight the scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, count]);
}

export function useInView(ref: RefObject<Element | null>, margin = "0px") {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: margin, threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, margin]);
  return visible;
}

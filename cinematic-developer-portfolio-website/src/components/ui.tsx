import { useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useInView } from "../hooks";
import { WORDMARK, slabPoints } from "../lib/slabs";

export function Arrow({ diagonal = false, className = "" }: { diagonal?: boolean; className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      {diagonal ? (
        <path d="M4 14 14 4M5.5 4H14v8.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
      ) : (
        <path d="M2.5 9h13M10.5 4l5 5-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
      )}
    </svg>
  );
}

export function ArrowDown() {
  return (
    <svg width="16" height="20" viewBox="0 0 16 20" fill="none" aria-hidden="true">
      <path d="M8 1v16m-5-5 5 5 5-5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function scrollTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (window.__lenis) window.__lenis.scrollTo(el, { duration: 1.6 });
  else el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export function NavLink({ href, onClick, children, ...rest }: LinkProps) {
  return (
    <a
      href={href}
      onClick={(e) => {
        if (href.startsWith("#")) {
          e.preventDefault();
          scrollTo(href.slice(1));
        }
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

export function Button({ children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={`pill ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function Reveal({ children, className = "", delay = 0, as: Tag = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "span" | "li" | "p" | "h2" }) {
  const ref = useRef<HTMLElement | null>(null);
  const visible = useInView(ref);
  const Component = Tag as "div";
  return (
    <Component ref={ref as React.RefObject<HTMLDivElement>} className={`reveal ${visible ? "is-in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Component>
  );
}

export function Rule({ label, index, light = false }: { label: string; index: string; light?: boolean }) {
  return (
    <div className={`section-rule ${light ? "is-light" : ""}`}>
      <Reveal className="section-rule__label">
        <span>{label}</span>
        <span className="section-rule__line" />
        <span>{index}</span>
      </Reveal>
    </div>
  );
}

export function SlabLogo({ className = "", title = "Hassan" }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${WORDMARK.w} ${WORDMARK.h}`} role="img" aria-label={title}>
      <g fill="currentColor">
        {WORDMARK.slabs.map((slab, i) => (
          <polygon key={i} points={slabPoints(slab, WORDMARK.h)} />
        ))}
      </g>
    </svg>
  );
}

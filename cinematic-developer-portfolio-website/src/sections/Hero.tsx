import { useEffect, useRef, useState } from "react";
import { headline, subtitle } from "../content";
import { Arrow, ArrowDown, NavLink, SlabLogo } from "../components/ui";
import { Scene } from "../components/Scene";
import { useReducedMotion, useScrollVar } from "../hooks";

export function Hero() {
  const host = useRef<HTMLElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  useScrollVar(host);
  const reduced = useReducedMotion();

  return (
    <section className="hero scene-host" id="top" ref={host} data-theme="dark">
      <Scene room="hall" hostRef={host} anchorRef={mark} anchorClass="hero__mark">
        <FallbackMark lines={["HASSAN"]} />
      </Scene>

      <div className="hero__content">
        <div className="hero__eyebrow">
          <span className="hero__name">Hassan</span>
          <span className="hero__role">Creative technologist · AI · 3D · Software</span>
        </div>
        <h1 className="hero__title display" aria-label={headline.join(" ")}>
          <span className="hero__line hero__line--one" aria-hidden="true">
            {headline[0]}
          </span>{" "}
          <span className="hero__line hero__line--two" aria-hidden="true">
            {headline[1]}
          </span>
        </h1>
        <div className="hero__bottom">
          <p className="hero__subtitle">{subtitle}</p>
          <div className="hero__actions">
            <NavLink href="#work" className="pill pill--solid">
              Explore My Work <Arrow />
            </NavLink>
            <NavLink href="#contact" className="pill pill--ghost">
              Let’s Connect <Arrow diagonal />
            </NavLink>
          </div>
        </div>
      </div>
      <div className="hero__foot">
        <span>Scroll to enter</span>
        <ArrowDown />
        <span className="hero__index">00 / 09</span>
      </div>
      {reduced && <span className="sr-only">Reduced motion is on. The 3D scenes are presented as still images.</span>}
    </section>
  );
}

function FallbackMark({ lines }: { lines: string[] }) {
  return (
    <svg className="fallback-word" viewBox="0 0 63 28" preserveAspectRatio="xMidYMid meet">
      <text x="50%" y="32%" textAnchor="middle" fill="currentColor" fontFamily="Archivo, sans-serif" fontWeight="300" fontSize="7">
        {lines[0]}
      </text>
      {lines[1] && (
        <text x="50%" y="88%" textAnchor="middle" fill="currentColor" fontFamily="Archivo, sans-serif" fontWeight="300" fontSize="7">
          {lines[1]}
        </text>
      )}
    </svg>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      setScrolled(scrollY > 24);
      const under = document
        .elementsFromPoint(innerWidth / 2, 42)
        .find((el) => !el.closest(".site-header") && !el.closest(".menu"));
      const themed = under?.closest("[data-theme]") as HTMLElement | null;
      setTheme(themed?.dataset.theme ?? "dark");
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("menu-open", open);
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("menu-open");
      removeEventListener("keydown", onKey);
    };
  }, [open]);

  const links = [
    ["Work", "work"],
    ["About", "about"],
    ["Lab", "lab"],
    ["Contact", "contact"],
  ];

  return (
    <header className={`site-header ${scrolled ? "is-scrolled" : ""} ${open ? "is-open" : ""}`} data-theme={open ? "dark" : theme}>
      <NavLink href="#top" className="site-header__logo" aria-label="Hassan, back to top" onClick={() => setOpen(false)}>
        <SlabLogo />
        <span>Hassan</span>
      </NavLink>
      <nav className="site-header__nav" aria-label="Main navigation">
        {links.map(([label, id]) => (
          <NavLink key={id} href={`#${id}`} onClick={() => setOpen(false)}>
            {label}
          </NavLink>
        ))}
      </nav>
      <NavLink href="#contact" className="site-header__cta" onClick={() => setOpen(false)}>
        Start a project <Arrow diagonal />
      </NavLink>
      <button className="site-header__menu" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
        <span />
        <span />
      </button>
      <div className="menu" aria-hidden={!open}>
        <p className="menu__eyebrow">Navigation</p>
        {links.map(([label, id], i) => (
          <NavLink key={id} href={`#${id}`} className="menu__link" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
            <span>0{i + 1}</span> {label}
          </NavLink>
        ))}
        <p className="menu__foot">Hassan — Beyond the ordinary.</p>
      </div>
    </header>
  );
}

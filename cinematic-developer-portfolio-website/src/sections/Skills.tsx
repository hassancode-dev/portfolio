import { useEffect, useRef } from "react";
import { tools } from "../content";
import { Reveal, Rule } from "../components/ui";
import { Scene } from "../components/Scene";
import { roomState, touch } from "../three/runtime";
import { useScrollVar } from "../hooks";

export function Skills() {
  const host = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const active = useRef(-1);
  useScrollVar(host);

  useEffect(() => {
    const state = roomState("samples");
    state.cells = () => {
      const canvas = host.current?.querySelector("canvas")?.getBoundingClientRect();
      if (!canvas || !grid.current) return undefined;
      return Array.from(grid.current.querySelectorAll<HTMLElement>("[data-sample]")).map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left - canvas.left, y: r.top - canvas.top, w: r.width, h: r.height };
      });
    };
    return () => {
      delete state.cells;
    };
  }, []);

  const activate = (index: number) => {
    if (active.current === index) return;
    active.current = index;
    roomState("samples").active = index;
    touch("samples");
    grid.current?.querySelectorAll<HTMLElement>(".material-tile").forEach((el, i) => el.classList.toggle("is-active", i === index));
  };

  return (
    <section className="skills scene-host" id="skills" ref={host} data-theme="dark">
      <Scene room="samples" hostRef={host} anchorRef={grid} />
      <div className="skills__layout">
        <div className="skills__head">
          <Rule label="Technologies" index="02" />
          <Reveal as="h2" className="display">
            Tools I’ve
            <br />
            worked with.
          </Reveal>
          <Reveal as="p" className="skills__note" delay={100}>
            Used in projects, not rated. The material library below is the same shader idea behind every scene on this page.
          </Reveal>
        </div>
        <div className="materials" ref={grid} onMouseLeave={() => activate(-1)}>
          {tools.map((tool, i) => (
            <button
              key={tool.name}
              className="material-tile"
              data-sample={i}
              onMouseEnter={() => activate(i)}
              onMouseMove={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                const x = (event.clientX - rect.left) / rect.width;
                const y = (event.clientY - rect.top) / rect.height;
                event.currentTarget.style.setProperty("--tile-rx", `${(0.5 - y) * 10}deg`);
                event.currentTarget.style.setProperty("--tile-ry", `${(x - 0.5) * 10}deg`);
                event.currentTarget.style.setProperty("--tile-px", `${x * 100}%`);
                event.currentTarget.style.setProperty("--tile-py", `${y * 100}%`);
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.setProperty("--tile-rx", "0deg");
                event.currentTarget.style.setProperty("--tile-ry", "0deg");
                activate(-1);
              }}
              onFocus={() => activate(i)}
              onBlur={() => activate(-1)}
              onClick={() => activate(i)}
              aria-label={`${tool.name}: ${tool.text}`}
            >
              <span className="material-tile__visual" aria-hidden="true">
                {(() => {
                  const logos = [
                    "python", "javascript", "html5", "threedotjs", "webgl", "flask",
                    "supabase", "openrouter",
                    "https://www.google.com/s2/favicons?domain=trychroma.com&sz=256",
                    "github", "vercel",
                    "https://www.google.com/s2/favicons?domain=spline.design&sz=256",
                  ];
                  const logo = logos[i];
                  const logoSrc = logo.startsWith("https://")
                    ? logo
                    : `https://cdn.simpleicons.org/${logo}/ffffff`;
                  return (
                    <img
                      className={tool.name === "HTML & CSS" ? "material-tile__logo material-tile__logo--web" : "material-tile__logo"}
                      src={logoSrc}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  );
                })()}
                {tool.name === "HTML & CSS" && (
                  <img className="material-tile__logo material-tile__logo--css" src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg" alt="" loading="lazy" decoding="async" />
                )}
              </span>
              <span className="material-tile__meta">
                <span className="material-tile__name">{tool.name}</span>
                <span className="material-tile__material">{tool.material}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="skills__hint" aria-live="polite">
          Hover, focus, or tap a sample. The light follows you.
        </p>
      </div>
    </section>
  );
}

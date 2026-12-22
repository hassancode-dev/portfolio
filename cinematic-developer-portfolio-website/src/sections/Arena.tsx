import { useRef, useState } from "react";
import { concepts, projects } from "../content";
import { Reveal } from "../components/ui";
import { Scene } from "../components/Scene";
import { roomState, touch } from "../three/runtime";
import { useScrollVar } from "../hooks";
import { ProjectHead, ProjectTitle } from "./ProjectHead";

export function Arena() {
  const host = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useScrollVar(host);
  const p = projects.arena;

  const select = (index: number) => {
    setActive(index);
    roomState("arena").layout = index;
    touch("arena");
  };

  return (
    <section className="project project--arena scene-host" id="arena" ref={host} data-theme="dark">
      <Scene room="arena" hostRef={host} anchorRef={visual} anchorClass="project__anchor project__anchor--arena" />
      <div className="project__content project__content--arena">
        <ProjectHead index="05" kind={p.kind} status={p.status} />
        <div className="arena__copy">
          <ProjectTitle>{p.name}</ProjectTitle>
          <Reveal as="p" className="project__description">
            {p.text}
          </Reveal>
          <div
            className="arena__tabs"
            role="tablist"
            aria-label="Game concept"
            onKeyDown={(event) => {
              if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === "Home" ? 0 : event.key === "End" ? concepts.length - 1 : (active + (event.key === "ArrowRight" ? 1 : -1) + concepts.length) % concepts.length;
              select(next);
              (event.currentTarget.children[next] as HTMLElement).focus();
            }}
          >
            {concepts.map((concept, i) => (
              <button
                key={concept.name}
                role="tab"
                aria-selected={active === i}
                className={`arena__tab ${active === i ? "is-active" : ""}`}
                tabIndex={active === i ? 0 : -1}
                onClick={() => select(i)}
                onMouseEnter={() => select(i)}
                onFocus={() => select(i)}
              >
                <span>0{i + 1}</span> {concept.name}
              </button>
            ))}
          </div>
          <p className="arena__detail" aria-live="polite">
            {concepts[active].text}
          </p>
        </div>
      </div>
    </section>
  );
}

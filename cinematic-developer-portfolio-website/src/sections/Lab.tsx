import { useRef, useState } from "react";
import { stages } from "../content";
import { Reveal, Rule } from "../components/ui";
import { Scene } from "../components/Scene";
import { roomState, touch } from "../three/runtime";
import { useStage, useScrollVar } from "../hooks";

export function Lab() {
  const host = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useScrollVar(host);
  useStage(host, stages.length, (index) => {
    setActive(index);
    roomState("core").value = index;
    touch("core");
  });

  const choose = (index: number) => {
    setActive(index);
    roomState("core").value = index;
    touch("core");
    const el = host.current;
    if (!el) return;
    const top = scrollY + el.getBoundingClientRect().top;
    const y = top + ((index + 0.5) / stages.length) * (el.offsetHeight - innerHeight);
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.1 });
    else window.scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <section className="lab scene-host theme-light" id="lab" ref={host} data-theme="light">
      <Scene room="core" hostRef={host} anchorRef={visual} anchorClass="lab__anchor" />
      <div className="lab__layout">
        <div className="lab__copy">
          <Rule label="The Evolution Lab" index="04" light />
          <Reveal as="h2" className="display">
            How an idea
            <br />
            survives.
          </Reveal>
          <Reveal as="p" className="lab__intro" delay={100}>
            Every project leaves a core sample. Scroll through mine: loose rubble, broken prototypes, the cracks that nearly ended them, and the polish
            at the far end.
          </Reveal>
          <ol className="lab__steps">
            {stages.map((stage, i) => (
              <li key={stage.name} className={active === i ? "is-active" : ""}>
                <button onClick={() => choose(i)} aria-current={active === i ? "step" : undefined}>
                  <span>0{i + 1}</span> {stage.name}
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="lab__caption" aria-live="polite">
          <span className="lab__caption-index">0{active + 1} / 05</span>
          <h3>{stages[active].name}</h3>
          <p>{stages[active].text}</p>
          <div className="lab__track" aria-hidden="true">
            <span style={{ transform: `scaleX(${(active + 1) / stages.length})` }} />
          </div>
        </div>
      </div>
    </section>
  );
}

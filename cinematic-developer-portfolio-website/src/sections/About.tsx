import { useRef } from "react";
import { about } from "../content";
import { Reveal, Rule } from "../components/ui";
import { Scene } from "../components/Scene";
import { roomState } from "../three/runtime";
import { useScrollVar } from "../hooks";

export function About() {
  const host = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  useScrollVar(host);

  const activate = (index: number) => {
    roomState("cairn").active = index;
  };

  return (
    <section className="about scene-host theme-light" id="about" ref={host} data-theme="light">
      <Scene room="cairn" hostRef={host} anchorRef={visual} anchorClass="about__visual" />
      <div className="about__layout">
        <div className="about__copy">
          <Rule label="About" index="01" light />
          <Reveal as="h2" className="display about__title">
            One person.
            <br />
            Many disciplines.
          </Reveal>
          <Reveal as="p" className="about__lead" delay={100}>
            {about.lead}
          </Reveal>
        </div>
        <ol className="about__list">
          {about.areas.map((area, i) => (
            <Reveal as="li" key={area.name} delay={i * 55}>
              <button
                className="about__item"
                onMouseEnter={() => activate(i)}
                onMouseLeave={() => activate(-1)}
                onFocus={() => activate(i)}
                onBlur={() => activate(-1)}
              >
                <span className="about__number">0{i + 1}</span>
                <span className="about__item-name">{area.name}</span>
                <span className="about__item-text">{area.text}</span>
              </button>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

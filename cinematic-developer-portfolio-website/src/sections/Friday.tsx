import { useRef } from "react";
import { projects } from "../content";
import { Reveal } from "../components/ui";
import { Scene } from "../components/Scene";
import { useScrollVar } from "../hooks";
import { ProjectHead, ProjectTitle } from "./ProjectHead";

export function Friday() {
  const host = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  useScrollVar(host);
  const p = projects.friday;
  return (
    <section className="project project--friday scene-host" id="friday" ref={host} data-theme="dark">
      <Scene room="friday" hostRef={host} anchorRef={visual} anchorClass="project__anchor project__anchor--friday" />
      <div className="project__content">
        <ProjectHead index="01" kind={p.kind} status={p.status} />
        <ProjectTitle>{p.name}</ProjectTitle>
        <div className="project__caption">
          <Reveal as="p" className="project__description">
            {p.text}
          </Reveal>
          <Reveal as="p" className="project__hint" delay={100}>
            {p.hint}
          </Reveal>
        </div>
      </div>
      <div className="project__footnote">
        <span>Conversational intelligence · Memory · Voice</span>
        <span>Python backend</span>
      </div>
    </section>
  );
}

import { useRef } from "react";
import { projects } from "../content";
import { Reveal } from "../components/ui";
import { Scene } from "../components/Scene";
import { useScrollVar } from "../hooks";
import { ProjectHead, ProjectTitle } from "./ProjectHead";

export function Court() {
  const host = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  useScrollVar(host);
  const p = projects.court;
  return (
    <section className="project project--court scene-host theme-light" id="court" ref={host} data-theme="light">
      <Scene room="court" hostRef={host} anchorRef={visual} anchorClass="project__anchor project__anchor--court" />
      <div className="project__content project__content--court">
        <ProjectHead index="04" kind={p.kind} status={p.status} light />
        <div className="court__caption">
          <ProjectTitle light>{p.name}</ProjectTitle>
          <Reveal as="p" className="project__description" delay={100}>
            {p.text}
          </Reveal>
          <Reveal as="p" className="project__hint" delay={150}>
            {p.hint}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

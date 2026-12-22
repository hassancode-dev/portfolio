import { useRef } from "react";
import { projects } from "../content";
import { Reveal } from "../components/ui";
import { Scene } from "../components/Scene";
import { useScrollVar } from "../hooks";
import { ProjectHead, ProjectTitle } from "./ProjectHead";

export function Drive() {
  const host = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  useScrollVar(host);
  const p = projects.drive;
  return (
    <section className="project project--drive scene-host" id="drive" ref={host} data-theme="dark">
      <Scene room="drive" hostRef={host} anchorRef={visual} anchorClass="project__anchor project__anchor--drive" />
      <div className="project__content project__content--drive">
        <ProjectHead index="03" kind={p.kind} status={p.status} />
        <ProjectTitle className="project__title--drive">{p.name}</ProjectTitle>
        <div className="drive__bottom">
          <Reveal as="p" className="project__description">
            {p.text}
          </Reveal>
          <Reveal as="p" className="project__hint drive__hint" delay={100}>
            <span className="drive__keys" aria-hidden="true">
              <i /> <i />
            </span>
            {p.hint}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

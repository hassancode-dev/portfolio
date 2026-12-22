import type { ReactNode } from "react";
import { Reveal, Rule } from "../components/ui";

export function ProjectHead({
  index,
  kind,
  status,
  light = false,
}: {
  index: string;
  kind: string;
  status: string;
  light?: boolean;
}) {
  return (
    <div className={`project__head ${light ? "is-light" : ""}`}>
      <Rule label={kind} index={index} light={light} />
      <Reveal as="span" className="project__status">
        <span className="project__status-dot" /> {status}
      </Reveal>
    </div>
  );
}

export function ProjectTitle({ children, light = false, className = "" }: { children: ReactNode; light?: boolean; className?: string }) {
  return (
    <Reveal as="h2" className={`project__title display ${light ? "is-light" : ""} ${className}`}>
      {children}
    </Reveal>
  );
}

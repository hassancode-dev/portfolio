import { useRef, useState, type FormEvent } from "react";
import { projects } from "../content";
import { Arrow, Reveal } from "../components/ui";
import { Scene } from "../components/Scene";
import { roomState, touch } from "../three/runtime";
import { useScrollVar } from "../hooks";
import { ProjectHead } from "./ProjectHead";

export function Nova() {
  const host = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  const [sent, setSent] = useState(false);
  useScrollVar(host);
  const p = projects.nova;

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = String(data.get("message") ?? "").trim();
    if (!text) return;
    const state = roomState("nova");
    (state.outbox ??= []).push(text.slice(0, 180));
    touch("nova");
    form.reset();
    setSent(true);
  };

  return (
    <section className="project project--nova scene-host theme-light" id="nova" ref={host} data-theme="light">
      <Scene room="nova" hostRef={host} anchorRef={visual} anchorClass="project__anchor project__anchor--nova" />
      <div className="project__content project__content--nova">
        <ProjectHead index="02" kind={p.kind} status={p.status} light />
        <div className="nova__heading">
          <Reveal as="h2" className="project__title project__title--nova display">
            LetsChat <span>— NOVA</span>
          </Reveal>
          <Reveal as="p" className="project__description" delay={100}>
            {p.text}
          </Reveal>
        </div>
        <div className="nova__compose">
          <p className="project__hint">{p.hint}</p>
          <form onSubmit={send}>
            <label htmlFor="nova-message">Your message to the room</label>
            <div className="nova__field">
              <input id="nova-message" name="message" maxLength={180} placeholder="Type something short…" autoComplete="off" required />
              <button className="pill pill--dark" type="submit">
                Send <Arrow />
              </button>
            </div>
            <p className="nova__status" role="status">
              {sent ? "It’s in the room. Scroll to walk back through the conversation." : "It stays in this browser. Nothing is uploaded."}
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}

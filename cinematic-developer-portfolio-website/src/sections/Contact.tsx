import { useRef, useState, type FormEvent } from "react";
import { contacts, headline } from "../content";
import { Arrow, ArrowDown, Reveal, Rule } from "../components/ui";
import { Scene } from "../components/Scene";
import { useScrollVar } from "../hooks";

export function Contact() {
  const host = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState("This opens your email app with the message filled in. Nothing is stored on this site.");
  const [copied, setCopied] = useState(false);
  useScrollVar(host);

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!name || !email || !message) return;
    const subject = `Portfolio inquiry from ${name}`;
    const body = `${message}\n\nFrom: ${name}\nReply to: ${email}`;
    setNote("Your email app should open now. Send the prepared message there and it will reach Hassan.");
    window.location.href = `mailto:${contacts.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(contacts.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = contacts.emailHref;
    }
  };

  return (
    <section className="contact scene-host" id="contact" ref={host} data-theme="dark">
      <Scene room="hall" view="talk" hostRef={host} anchorRef={visual} anchorClass="contact__anchor">
        <div className="contact__fallback">LET’S TALK</div>
      </Scene>
      <div className="contact__layout">
        <div className="contact__intro">
          <Rule label="Contact" index="08" />
          <Reveal as="h2" className="display">
            Have something
            <br />
            in mind?
          </Reveal>
          <Reveal as="p" delay={100}>
            Tell me what you’re trying to build, what’s getting in the way, or what you want to explore. I read every message.
          </Reveal>
        </div>
        <form className="contact__form" onSubmit={send}>
          <div className="field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" type="text" autoComplete="name" placeholder="Your name" required />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
          </div>
          <div className="field">
            <label htmlFor="message">Message</label>
            <textarea id="message" name="message" rows={4} placeholder="A few lines about the idea…" required />
          </div>
          <button className="pill pill--solid contact__send" type="submit">
            Send Message <Arrow diagonal />
          </button>
          <p className="contact__note" role="status">
            {note}
          </p>
        </form>
        <div className="contact__direct">
          <p className="contact__direct-label">Or reach me directly</p>
          <a className="contact__email" href={contacts.emailHref}>
            {contacts.email}
          </a>
          <button className="contact__copy" onClick={copy} type="button">
            {copied ? "Copied" : "Copy email"}
          </button>
          <div className="contact__links">
            <a href={contacts.instagramHref} target="_blank" rel="noreferrer">
              Instagram <span>@{contacts.instagram}</span> <Arrow diagonal />
            </a>
            <a href={contacts.whatsappHref} target="_blank" rel="noreferrer">
              WhatsApp <span>{contacts.whatsapp}</span> <Arrow diagonal />
            </a>
            <a href={contacts.emailHref}>
              Email <span>{contacts.email}</span> <Arrow diagonal />
            </a>
          </div>
        </div>
      </div>
      <div className="contact__scroll" aria-hidden="true">
        <ArrowDown />
      </div>
      <span className="sr-only">{headline.join(" ")}</span>
    </section>
  );
}

const toTop = () => {
  if (window.__lenis) window.__lenis.scrollTo(0, { duration: 1.8 });
  else window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};

export function Footer() {
  return (
    <footer className="footer" data-theme="dark">
      <div className="footer__top">
        <a className="footer__mark" href="#top" onClick={(e) => { e.preventDefault(); toTop(); }}>
          HASSAN <span>— Beyond the Ordinary.</span>
        </a>
        <p>Still learning. Always building. Never settling.</p>
      </div>
      <div className="footer__bottom">
        <span>© {new Date().getFullYear()} Hassan</span>
        <span>Creative technologist · AI · 3D · Software</span>
        <nav aria-label="Social links">
          <a href={contacts.emailHref}>Email</a>
          <a href={contacts.instagramHref} target="_blank" rel="noreferrer">
            Instagram
          </a>
          <a href={contacts.whatsappHref} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
        </nav>
        <a href="#top" onClick={(e) => { e.preventDefault(); toTop(); }}>
          Back to top ↑
        </a>
      </div>
    </footer>
  );
}

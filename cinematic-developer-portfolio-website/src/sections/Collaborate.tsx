import { inquiries } from "../content";
import { Arrow, Reveal, Rule, scrollTo } from "../components/ui";

export function Collaborate() {
  const start = (opener: string) => {
    const field = document.getElementById("message") as HTMLTextAreaElement | null;
    if (field && !field.value) {
      field.value = opener;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    scrollTo("contact");
    setTimeout(() => field?.focus({ preventScroll: true }), 900);
  };

  return (
    <section className="collaborate" id="collaborate" data-theme="dark">
      <Rule label="Collaboration" index="07" />
      <div className="collaborate__head">
        <Reveal as="h2" className="display">
          Bring the
          <br />
          ambitious part.
        </Reveal>
        <Reveal as="p" delay={100}>
          Every project is scoped around what you’re trying to make. Start with an inquiry; we can work out the shape, timeline, and fit from there.
        </Reveal>
      </div>
      <div className="collaborate__grid">
        {inquiries.map((item, i) => (
          <Reveal key={item.name} delay={i * 80}>
            <article className="inquiry">
              <span className="inquiry__number">0{i + 1}</span>
              <h3>{item.name}</h3>
              <p>{item.text}</p>
              <button className="text-link" onClick={() => start(item.opener)}>
                {item.action} <Arrow />
              </button>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

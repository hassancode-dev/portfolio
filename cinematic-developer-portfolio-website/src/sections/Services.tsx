import { services } from "../content";
import { Arrow, Reveal, Rule } from "../components/ui";

export function Services() {
  return (
    <section className="services theme-light" id="services" data-theme="light">
      <Rule label="Services" index="05" light />
      <div className="services__head">
        <Reveal as="h2" className="display">
          What I can
          <br />
          build with you.
        </Reveal>
        <Reveal as="p" delay={100}>
          I’m open to project work and collaborations. These are areas I can contribute to; every scope starts with the problem, not a package.
        </Reveal>
      </div>
      <ol className="services__list">
        {services.map((service, i) => (
          <Reveal as="li" key={service.name} delay={i * 40}>
            <details className="service" name="service">
              <summary>
                <span className="service__number">0{i + 1}</span>
                <span className="service__name">{service.name}</span>
                <span className="service__icon" aria-hidden="true" />
              </summary>
              <p>{service.text}</p>
            </details>
          </Reveal>
        ))}
      </ol>
      <Reveal className="services__foot">
        <p>Not sure where your idea fits? That usually makes it more interesting.</p>
        <a className="text-link" href="#contact">
          Tell me about it <Arrow />
        </a>
      </Reveal>
    </section>
  );
}

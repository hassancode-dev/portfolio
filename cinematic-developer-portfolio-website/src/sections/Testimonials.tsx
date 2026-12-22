import { Reveal, Rule } from "../components/ui";

export function Testimonials() {
  return (
    <section className="testimonials" id="feedback" data-theme="dark">
      <Rule label="Testimonials" index="06" />
      <div className="testimonials__head">
        <Reveal as="h2" className="display">
          Words earned,
          <br />
          not written.
        </Reveal>
        <Reveal as="p" delay={100}>
          This space is reserved for verified feedback from real projects. No borrowed logos, no invented quotes, and no anonymous five-star reviews.
        </Reveal>
      </div>
      <div className="testimonials__frame">
        <Reveal className="testimonials__empty">
          <span className="testimonials__mark" aria-hidden="true">
            “”
          </span>
          <h3>Future verified feedback</h3>
          <p>When a collaboration ships, feedback from the people it was built with can live here, with their permission.</p>
        </Reveal>
        <div className="testimonials__slots" aria-hidden="true">
          <span>01</span>
          <span>02</span>
          <span>03</span>
        </div>
      </div>
    </section>
  );
}

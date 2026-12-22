import { projects } from "../content";
import { Arrow, NavLink, Reveal, Rule } from "../components/ui";

const list = [
  ["friday", "F.R.I.D.A.Y", "AI assistant", "01"],
  ["nova", "LetsChat — NOVA", "3D messaging platform", "02"],
  ["drive", "Open-World Driving Game", "Browser game", "03"],
  ["court", "Immersive 3D Portfolio", "Interactive experience", "04"],
  ["arena", "Roblox Game Concepts", "Game design", "05"],
] as const;

export function WorkIndex() {
  return (
    <section className="work-index" id="work" data-theme="dark">
      <Rule label="Featured projects" index="03" />
      <div className="work-index__head">
        <Reveal as="h2" className="display">
          Built to be
          <br />
          experienced.
        </Reveal>
        <Reveal as="p" delay={100}>
          Five projects at different stages of becoming. Each scene below is live, not a screenshot.
        </Reveal>
      </div>
      <ol className="work-index__list">
        {list.map(([id, name, kind, n], i) => (
          <Reveal as="li" key={id} delay={i * 50}>
            <NavLink href={`#${id}`} className="work-index__item">
              <span className="work-index__number">{n}</span>
              <span className="work-index__name">{name}</span>
              <span className="work-index__kind">{kind}</span>
              <span className="work-index__status">{projects[id].status}</span>
              <Arrow diagonal className="work-index__arrow" />
            </NavLink>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

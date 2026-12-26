import { projectCards, seeAll, work, type Project } from "@/content/portfolio";
import ActionLink from "./ActionLink";
import ProjectCard from "./ProjectCard";

/** How many to show when none of the projects is switched on for Home. */
const FALLBACK = 3;

/** Selected work: the projects switched on for Home; the rest are on their own pages. */
export default function Work({
  content = work,
  items = projectCards,
  more = seeAll.projects,
}: {
  content?: typeof work;
  items?: Project[];
  more?: { label: string; href: string };
}) {
  const featured = items.filter((p) => p.featured);
  const shown = featured.length > 0 ? featured : items.slice(0, FALLBACK);
  if (shown.length === 0) return null;
  return (
    <section className="block" id="work">
      <div className="sec-head rise">
        <h2>{content.title}</h2>
        {content.intro && <p>{content.intro}</p>}
      </div>
      <div className="projects">
        {shown.map((p, i) => (
          <ProjectCard project={p} key={i} />
        ))}
      </div>
      <p className="more">
        <ActionLink link={more} primary />
      </p>
    </section>
  );
}

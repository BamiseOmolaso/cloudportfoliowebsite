import type { Project } from "@/content/portfolio";
import ActionLink from "./ActionLink";
import { ToolChip } from "./BrandIcon";
import FlowStrip from "./FlowStrip";

/** One project on Home and on the Data and Cloud pages, with its status tag. */
export default function ProjectCard({ project: p }: { project: Project }) {
  return (
    <article className="proj rise">
      <div className="proj-top">
        <h3>{p.title}</h3>
        <span
          className={`status ${p.status.toLowerCase().replace(/\s+/g, "-")}`}
        >
          {p.status}
        </span>
      </div>
      <p>{p.blurb ?? p.body}</p>
      {p.flow && <FlowStrip steps={p.flow} />}
      <div className="chips">
        {(p.stack ?? []).map((t) => (
          <ToolChip key={t} label={t} />
        ))}
      </div>
      <div className="proj-links">
        {(p.links ?? []).map((l) => (
          <ActionLink key={l.href} link={l} about={p.title} primary />
        ))}
        {p.note && <span className="proj-note">{p.note}</span>}
      </div>
    </article>
  );
}

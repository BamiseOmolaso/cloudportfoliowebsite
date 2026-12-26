import Link from "next/link";
import { tracks, type Project, type TrackId } from "@/content/portfolio";
import ProjectCard from "./ProjectCard";

/** The projects of one track (data or cloud), drawn like the home page's selected work. */
export default function TrackPage({
  track,
  items,
  both,
}: {
  track: TrackId;
  items: Project[];
  /** The site is showing both sides, so link to the other one. */
  both: boolean;
}) {
  const t = tracks[track];
  const other = tracks[track === "data" ? "cloud" : "data"];
  return (
    <section className="block" aria-labelledby="track-title">
      <div className="sec-head rise">
        <span className="label">{t.label}</span>
        <h2 id="track-title">{t.title}</h2>
        {t.intro && <p>{t.intro}</p>}
        <p>
          <Link className="btn primary" href={t.cv.href}>
            {t.cv.label} →
          </Link>
        </p>
      </div>
      <div className="projects">
        {items.map((p, i) => (
          <ProjectCard project={p} key={i} />
        ))}
      </div>
      {both && (
        <p className="more">
          <Link className="btn" href={other.href}>
            {other.cardTitle} →
          </Link>
        </p>
      )}
    </section>
  );
}

import { seeAll, timeline } from "@/content/portfolio";
import type { TimelineEntry } from "@/content/portfolio";
import ActionLink from "./ActionLink";

/** The full page opens on this many years; the rest wait behind a button. */
const YEARS_OPEN = 2;

function Years({ entries }: { entries: TimelineEntry[] }) {
  const years = Array.from(new Set(entries.map((e) => e.year)));
  return (
    <ol className="time">
      {years.map((year) => (
        <li className="time-year" key={year}>
          <h3>{year}</h3>
          <ol>
            {entries
              .filter((e) => e.year === year)
              .map((e, i) => (
                <li
                  className="time-i rise"
                  data-tag={e.tag.toLowerCase()}
                  key={i}
                >
                  <p className="time-top">
                    <span className="when">{e.when}</span>
                    <span className="chip">{e.tag}</span>
                  </p>
                  <h4>{e.title}</h4>
                  {e.body && <p>{e.body}</p>}
                  {e.link && <ActionLink link={e.link} about={e.title} />}
                </li>
              ))}
          </ol>
        </li>
      ))}
    </ol>
  );
}

/** From medicine to now, newest first, under the year each entry began. `limit` shows the newest few. */
export default function Timeline({
  limit,
  content = timeline,
}: {
  limit?: number;
  content?: typeof timeline;
}) {
  // Stored oldest first (see the note on `timeline`). The years always run downwards, even if
  // an entry was added in the admin in the wrong place.
  const newest = [...content.entries]
    .reverse()
    .sort((a, b) => Number(b.year) - Number(a.year))
    .slice(0, limit);
  const open = Array.from(new Set(newest.map((e) => e.year))).slice(
    0,
    YEARS_OPEN,
  );
  const earlier = newest.filter((e) => !open.includes(e.year));
  return (
    <section className="block" id="timeline">
      <div className="sec-head rise">
        <span className="label">{content.label}</span>
        <h2>{content.title}</h2>
        {content.intro && <p>{content.intro}</p>}
      </div>
      <Years entries={newest.filter((e) => open.includes(e.year))} />
      {earlier.length > 0 && (
        <details className="time-more">
          <summary className="btn">
            {content.earlier} ({earlier[earlier.length - 1].year} to{" "}
            {earlier[0].year})
          </summary>
          <Years entries={earlier} />
        </details>
      )}
      {limit && limit < content.entries.length && (
        <p className="more">
          <ActionLink link={seeAll.timeline} primary />
        </p>
      )}
    </section>
  );
}

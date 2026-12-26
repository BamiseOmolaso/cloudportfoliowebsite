import { seeAll, timeline } from "@/content/portfolio";
import ActionLink from "./ActionLink";

/** From medicine to now, newest first, under the year each entry began. `limit` shows the newest few. */
export default function Timeline({
  limit,
  content = timeline,
}: {
  limit?: number;
  content?: typeof timeline;
}) {
  // Stored oldest first (see the note on `timeline`).
  const newest = [...content.entries].reverse().slice(0, limit);
  const years = Array.from(new Set(newest.map((e) => e.year)));
  return (
    <section className="block" id="timeline">
      <div className="sec-head rise">
        <span className="label">{content.label}</span>
        <h2>{content.title}</h2>
        <p>{content.intro}</p>
      </div>
      <ol className="time">
        {years.map((year) => (
          <li className="time-year" key={year}>
            <h3>{year}</h3>
            <ol>
              {newest
                .filter((e) => e.year === year)
                .map((e) => (
                  <li className="time-i rise" key={e.title}>
                    <p className="time-top">
                      <span className="when">{e.when}</span>
                      <span className="chip">{e.tag}</span>
                    </p>
                    <h4>{e.title}</h4>
                    <p>{e.body}</p>
                    {e.link && <ActionLink link={e.link} about={e.title} />}
                  </li>
                ))}
            </ol>
          </li>
        ))}
      </ol>
      {limit && limit < content.entries.length && (
        <p className="more">
          <ActionLink link={seeAll.timeline} primary />
        </p>
      )}
    </section>
  );
}

import Image from "next/image";
import { platformProof } from "@/content/platform";
import { activeProjects } from "@/content/portfolio";
import ActionLink from "./ActionLink";
import FlowStrip from "./FlowStrip";
import StatGrid from "./StatGrid";

/** What I am building now: a real screenshot, or the path a request takes. */
export default function ActiveProjects({
  content = activeProjects,
  proof = platformProof,
}: {
  content?: typeof activeProjects;
  proof?: typeof platformProof;
}) {
  return (
    <section className="block" id="active">
      <div className="sec-head rise">
        <span className="label">{content.label}</span>
        <h2>{content.title}</h2>
        {content.intro && <p>{content.intro}</p>}
      </div>
      <div className="projects active">
        {content.items.map((p, i) => (
          <article
            className={p.lead ? "proj lead-card rise" : "proj rise"}
            key={i}
          >
            {p.image && (
              <Image
                className="proj-shot"
                src={p.image.src}
                alt={p.image.alt}
                width={1280}
                height={720}
                sizes="(max-width: 45rem) 100vw, 24rem"
              />
            )}
            <div className="proj-main">
              <div className="proj-top">
                <h3>{p.title}</h3>
                <span
                  className={`status ${p.status.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  {p.status}
                </span>
              </div>
              <p>{p.body}</p>
              {p.flow && <FlowStrip steps={p.flow} />}
              <div className="proj-links">
                {p.link && <ActionLink link={p.link} about={p.title} primary />}
                {p.note && <span className="proj-note">{p.note}</span>}
              </div>
            </div>
            {p.lead && (
              <div className="proj-proof">
                <StatGrid stats={proof.stats} />
                <p className="fine">{proof.note}</p>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

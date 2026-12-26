import {
  platformDecisions,
  platformIncidents,
  platformLayers,
  platformProof,
  platformRelease,
} from "@/content/platform";
import ActionLink from "./ActionLink";
import { ToolChip } from "./BrandIcon";
import MapRows from "./MapRows";
import StatGrid from "./StatGrid";

/** Under the platform's diagram: proof, every layer, the Kubernetes reasoning and what broke. */
export default function PlatformDepth() {
  return (
    <div className="depth">
      <section aria-label="Proof in numbers">
        <StatGrid stats={platformProof.stats} />
        <p className="fine">{platformProof.note}</p>
      </section>

      <section aria-labelledby="release">
        <h2 className="embed-title" id="release">
          {platformRelease.title}
        </h2>
        {platformRelease.intro && (
          <p className="lead">{platformRelease.intro}</p>
        )}
        <MapRows rows={platformRelease.rows} />
      </section>

      <section aria-labelledby="layers">
        <h2 className="embed-title" id="layers">
          {platformLayers.title}
        </h2>
        {platformLayers.intro && <p className="lead">{platformLayers.intro}</p>}
        <div className="projects">
          {platformLayers.items.map((l) => (
            <article className="proj" key={l.title}>
              <h3>{l.title}</h3>
              <p>{l.body}</p>
              <div className="chips">
                {l.tools.map((t) => (
                  <ToolChip key={t} label={t} />
                ))}
              </div>
              <div className="proj-links">
                <ActionLink
                  link={{ label: platformLayers.cta, href: l.href }}
                  about={l.title}
                />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="decisions">
        <h2 className="embed-title" id="decisions">
          {platformDecisions.title}
        </h2>
        <MapRows rows={platformDecisions.rows} />
      </section>

      <section aria-labelledby="broke">
        <h2 className="embed-title" id="broke">
          {platformIncidents.title}
        </h2>
        <div className="projects">
          {platformIncidents.items.map((i) => (
            <article className="proj" key={i.title}>
              <h3>{i.title}</h3>
              <p>{i.happened}</p>
              <p>
                <strong>Cause:</strong> {i.found}
              </p>
              <p>
                <strong>Fix:</strong> {i.fixed}
              </p>
              <div className="proj-links">
                <ActionLink
                  link={{ label: "Read the notes", href: i.href }}
                  about={i.title}
                />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

import { Fragment, type ReactNode } from "react";
import { withEdits } from "@/content/lists";
import {
  platformDecisions,
  platformIncidents,
  platformLayers,
  platformProof,
  platformRelease,
} from "@/content/platform";
import { pipeline } from "@/content/portfolio";
import { layoutKey, resolveSections } from "@/content/sections";
import ActionLink from "./ActionLink";
import { ToolChip } from "./BrandIcon";
import MapRows from "./MapRows";
import PipelineDemo from "./PipelineDemo";
import StatGrid from "./StatGrid";

/** Every section of the platform page by id, so Home can show one too. */
export function platformParts(
  edits: Record<string, string>,
): Record<string, ReactNode> {
  const proof = withEdits("platformProof", platformProof, edits);
  const release = withEdits("platformRelease", platformRelease, edits);
  const layers = withEdits("platformLayers", platformLayers, edits);
  const decisions = withEdits("platformDecisions", platformDecisions, edits);
  const incidents = withEdits("platformIncidents", platformIncidents, edits);

  return {
    proof: (
      <section aria-label="Proof in numbers">
        <StatGrid stats={proof.stats} />
        <p className="fine">{proof.note}</p>
      </section>
    ),
    release: (
      <section aria-labelledby="release">
        <h2 className="embed-title" id="release">
          {release.title}
        </h2>
        {release.intro && <p className="lead">{release.intro}</p>}
        <MapRows rows={release.rows} />
      </section>
    ),
    pipeline: (
      <PipelineDemo content={withEdits("pipeline", pipeline, edits)} embedded />
    ),
    layers: (
      <section aria-labelledby="layers">
        <h2 className="embed-title" id="layers">
          {layers.title}
        </h2>
        {layers.intro && <p className="lead">{layers.intro}</p>}
        <div className="projects">
          {layers.items.map((l, i) => (
            <article className="proj" key={i}>
              <h3>{l.title}</h3>
              <p>{l.body}</p>
              <div className="chips">
                {l.tools.map((t) => (
                  <ToolChip key={t} label={t} />
                ))}
              </div>
              <div className="proj-links">
                <ActionLink
                  link={{ label: layers.cta, href: l.href }}
                  about={l.title}
                />
              </div>
            </article>
          ))}
        </div>
      </section>
    ),
    decisions: (
      <section aria-labelledby="decisions">
        <h2 className="embed-title" id="decisions">
          {decisions.title}
        </h2>
        <MapRows rows={decisions.rows} />
      </section>
    ),
    broke: (
      <section aria-labelledby="broke">
        <h2 className="embed-title" id="broke">
          {incidents.title}
        </h2>
        <div className="projects">
          {incidents.items.map((i, n) => (
            <article className="proj" key={n}>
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
    ),
  };
}

/**
 * Under the platform's diagram: the figures, how a change goes live, every layer, the Kubernetes
 * reasoning and the incidents. `edits` is what was changed at Admin > Pages > Production platform.
 */
export default function PlatformDepth({
  edits = {},
}: {
  edits?: Record<string, string>;
}) {
  const parts = platformParts(edits);
  return (
    <div className="depth">
      {resolveSections("platform", edits[layoutKey("platform")])
        .filter((s) => s.visible)
        .map((s) => (
          <Fragment key={s.id}>{parts[s.id]}</Fragment>
        ))}
    </div>
  );
}

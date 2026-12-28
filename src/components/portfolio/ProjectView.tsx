import { fontVars } from "@/app/fonts";
import { hetznerView, projectViews } from "@/content/project-views";
import PlatformDepth from "./PlatformDepth";
import StackTabs from "./StackTabs";

/**
 * The architecture view for a project's detail page, if it has one. The diagram's
 * styles are scoped under `.pf`, so it is wrapped in a bare `.pf` (no page-sized
 * background or padding: see `.pf-embed`).
 */
export default function ProjectView({
  slug,
  edits = {},
}: {
  slug: string;
  /** What was changed in the admin panel (see getOverrides). */
  edits?: Record<string, string>;
}) {
  const view = projectViews[slug];
  if (!view) return null;
  return (
    <div className={`pf pf-embed ${fontVars}`} data-theme="dark">
      <h2 className="embed-title">{view.heading}</h2>
      <StackTabs view={view} idPrefix={`pv-${slug}`} />
      {view === hetznerView && <PlatformDepth edits={edits} />}
    </div>
  );
}

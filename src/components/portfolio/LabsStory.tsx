import { labsStory } from "@/content/portfolio";
import MapRows from "./MapRows";
import StatGrid from "./StatGrid";

/** How the practice labs are built, and the DevOps one in numbers. */
export default function LabsStory({
  content = labsStory,
}: {
  content?: typeof labsStory;
}) {
  return (
    <section className="block" id="labs">
      <div className="sec-head rise">
        <span className="label">{content.label}</span>
        <h2>{content.title}</h2>
        {content.intro && <p>{content.intro}</p>}
      </div>
      <div className="rise">
        <MapRows rows={content.steps} />
      </div>
      <div className="proof rise">
        <h3 className="sub">{content.statsTitle}</h3>
        <StatGrid stats={content.stats} />
      </div>
    </section>
  );
}

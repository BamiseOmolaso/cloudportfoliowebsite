import Link from "next/link";
import { platformProof } from "@/content/platform";
import { platformFeature, seeAll } from "@/content/portfolio";
import { hetznerView } from "@/content/project-views";
import StackTabs from "./StackTabs";
import StatGrid from "./StatGrid";

/**
 * The platform this site runs on, drawn on the landing page, with a link to the
 * full case study (which lives under Projects).
 */
export default function PlatformFeature({
  content = platformFeature,
  proof = platformProof,
}: {
  content?: { title: string; intro: string };
  proof?: typeof platformProof;
}) {
  return (
    <section className="block" id="platform">
      <div className="sec-head rise">
        <h2>{content.title}</h2>
        {content.intro && <p>{content.intro}</p>}
      </div>
      <div className="rise">
        <StackTabs view={hetznerView} idPrefix="home-platform" />
      </div>
      <div className="proof rise">
        <StatGrid stats={proof.stats} />
        <p className="fine">{proof.note}</p>
      </div>
      <p className="more">
        <Link className="btn primary" href={seeAll.platform.href}>
          {seeAll.platform.label} →
        </Link>
      </p>
    </section>
  );
}

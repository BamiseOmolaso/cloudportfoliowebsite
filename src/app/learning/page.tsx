import ActiveProjects from "@/components/portfolio/ActiveProjects";
import HostingStory from "@/components/portfolio/HostingStory";
import LabsStory from "@/components/portfolio/LabsStory";
import Patterns from "@/components/portfolio/Patterns";
import PortfolioShell from "@/components/portfolio/PortfolioShell";
import SiteFooter from "@/components/portfolio/SiteFooter";
import TerraformJourney from "@/components/portfolio/TerraformJourney";
import Timeline from "@/components/portfolio/Timeline";
import {
  activeProjects,
  hostingStory,
  labsStory,
  newsletter,
  patterns,
  patternsSection,
  terraformJourney,
  timeline,
} from "@/content/portfolio";
import { platformProof } from "@/content/platform";
import { withEdits } from "@/content/lists";
import { isShown } from "@/content/sections";
import { guardPage } from "@/lib/focus";
import { getOverrides, layoutFor, footerLocation } from "@/lib/site-content";
import { Fragment } from "react";
import { fontVars } from "../fonts";

export const metadata = {
  title: "Learning",
  description:
    "What I am building now, how this site moved from Vercel to AWS to my own Kubernetes platform, and the road from medicine to engineering.",
  alternates: { canonical: "/learning" },
};

// What I am learning and how it turned into production work.
export const dynamic = "force-dynamic";

export default async function LearningPage() {
  await guardPage("/learning");
  const o = await getOverrides();
  const layout = layoutFor("learning", o);
  const homeContact = isShown(layoutFor("home", o), "contact");

  const parts: Record<string, React.ReactNode> = {
    active: (
      <ActiveProjects
        content={withEdits("activeProjects", activeProjects, o)}
        proof={withEdits("platformProof", platformProof, o)}
      />
    ),
    hosting: (
      <HostingStory content={withEdits("hostingStory", hostingStory, o)} />
    ),
    labs: <LabsStory content={withEdits("labsStory", labsStory, o)} />,
    timeline: <Timeline content={withEdits("timeline", timeline, o)} />,
    journey: (
      <TerraformJourney
        content={withEdits("terraformJourney", terraformJourney, o)}
      />
    ),
    patterns: (
      <Patterns
        section={withEdits("patternsSection", patternsSection, o)}
        items={withEdits("patterns", patterns, o)}
      />
    ),
  };

  return (
    <PortfolioShell
      className={fontVars}
      onHome={false}
      contactHref={homeContact ? undefined : "/contact"}
    >
      <div className="wrap page-top" id="main">
        {layout
          .filter((s) => s.visible)
          .map((s) => (
            <Fragment key={s.id}>{parts[s.id]}</Fragment>
          ))}
        <SiteFooter
          newsletter={withEdits("newsletter", newsletter, o)}
          location={footerLocation(o)}
        />
      </div>
    </PortfolioShell>
  );
}

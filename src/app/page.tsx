import Contact from "@/components/portfolio/Contact";
import Hero from "@/components/portfolio/Hero";
import { LivePosts } from "@/components/portfolio/LiveFeeds";
import Patterns from "@/components/portfolio/Patterns";
import PipelineDemo from "@/components/portfolio/PipelineDemo";
import PlatformFeature from "@/components/portfolio/PlatformFeature";
import PortfolioShell from "@/components/portfolio/PortfolioShell";
import Results from "@/components/portfolio/Results";
import SiteFooter from "@/components/portfolio/SiteFooter";
import Timeline from "@/components/portfolio/Timeline";
import Tracks from "@/components/portfolio/Tracks";
import ToolsStrip from "@/components/portfolio/ToolsStrip";
import Work from "@/components/portfolio/Work";
import YouTube from "@/components/portfolio/YouTube";
import {
  hero,
  homeHero,
  newsletter,
  patterns,
  patternsSection,
  pipeline,
  platformFeature,
  profile,
  timeline,
  work,
} from "@/content/portfolio";
import { platformProof } from "@/content/platform";
import { withEdits } from "@/content/lists";
import { isShown } from "@/content/sections";
import {
  contactFor,
  footerLocation,
  getOverrides,
  layoutFor,
} from "@/lib/site-content";
import { Fragment } from "react";
import { fontVars } from "./fonts";

export const metadata = { alternates: { canonical: "/" } };

// Text edited in the admin panel is read per request.
export const dynamic = "force-dynamic";

// The landing page, in the order a visitor decides to hire someone:
//   Attention  the hero, then a choice: data or cloud
//   Interest   the platform this site runs on, the featured projects, the newest timeline entries
//   Action     one clear way to get in touch
// The other sections (tools, numbers, pipeline, patterns, posts, YouTube) are off by default to
// keep the page short, and can be switched on at Admin > Pages > Home.
// Each section shows a few items and links to a full page, so nothing is said twice:
//   /projects, /blog   the full lists (managed in the admin panel)
//   /projects/production-platform-on-hetzner   the platform in full
//   /learning          what I am building now, the full timeline and the Terraform journey
//   /about             where I've worked and why a doctor (in the menu, not repeated here)
export default async function HomePage() {
  const o = await getOverrides();
  const layout = layoutFor("home", o);
  const shown = (id: string) => isShown(layout, id);

  // Each section as it has always been drawn; only the order and which ones appear change.
  const parts: Record<string, React.ReactNode> = {
    hero: (
      <Hero
        workHref={
          shown("tracks") ? "#tracks" : shown("work") ? "#work" : "/projects"
        }
        content={{
          hero: withEdits("hero", hero, o),
          homeHero: withEdits("homeHero", homeHero, o),
          role: withEdits("profile", profile, o).role,
        }}
      />
    ),
    tracks: <Tracks />,
    tools: <ToolsStrip />,
    results: <Results />,
    work: <Work content={withEdits("work", work, o)} />,
    platform: (
      <PlatformFeature
        content={withEdits("platformFeature", platformFeature, o)}
        proof={withEdits("platformProof", platformProof, o)}
      />
    ),
    timeline: (
      <Timeline limit={3} content={withEdits("timeline", timeline, o)} />
    ),
    pipeline: <PipelineDemo content={withEdits("pipeline", pipeline, o)} />,
    patterns: (
      <Patterns
        limit={2}
        section={withEdits("patternsSection", patternsSection, o)}
        items={withEdits("patterns", patterns, o)}
      />
    ),
    posts: <LivePosts />,
    youtube: <YouTube />,
    contact: <Contact content={contactFor(o)} />,
  };

  return (
    <PortfolioShell
      className={fontVars}
      contactHref={shown("contact") ? undefined : "/contact"}
    >
      <div className="wrap">
        {layout
          .filter((s) => s.visible)
          .map((s) => (
            <Fragment key={s.id}>
              {parts[s.id]}
              {/* Where "Skip to content" lands: just after the opening. */}
              {s.id === "hero" && <div id="main" tabIndex={-1} />}
            </Fragment>
          ))}
        <SiteFooter
          newsletter={withEdits("newsletter", newsletter, o)}
          location={footerLocation(o)}
        />
      </div>
    </PortfolioShell>
  );
}

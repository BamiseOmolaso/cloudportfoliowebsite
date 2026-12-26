import ActiveProjects from "@/components/portfolio/ActiveProjects";
import Contact from "@/components/portfolio/Contact";
import Hero from "@/components/portfolio/Hero";
import HostingStory from "@/components/portfolio/HostingStory";
import LabsStory from "@/components/portfolio/LabsStory";
import { LivePosts } from "@/components/portfolio/LiveFeeds";
import Patterns from "@/components/portfolio/Patterns";
import PipelineDemo from "@/components/portfolio/PipelineDemo";
import { platformParts } from "@/components/portfolio/PlatformDepth";
import PlatformFeature from "@/components/portfolio/PlatformFeature";
import PortfolioShell from "@/components/portfolio/PortfolioShell";
import { Clinical, Record as WorkRecord } from "@/components/portfolio/Record";
import Results from "@/components/portfolio/Results";
import SiteFooter from "@/components/portfolio/SiteFooter";
import TerraformJourney from "@/components/portfolio/TerraformJourney";
import Timeline from "@/components/portfolio/Timeline";
import Tracks from "@/components/portfolio/Tracks";
import ToolsStrip from "@/components/portfolio/ToolsStrip";
import Work from "@/components/portfolio/Work";
import YouTube from "@/components/portfolio/YouTube";
import {
  activeProjects,
  certifications,
  clinical,
  dataProjectCards,
  experience,
  hero,
  homeHero,
  hostingStory,
  labsStory,
  newsletter,
  patterns,
  patternsSection,
  pipeline,
  platformFeature,
  profile,
  projectCards,
  record,
  seeAll,
  terraformJourney,
  timeline,
  tracks,
  work,
} from "@/content/portfolio";
import { platformProof } from "@/content/platform";
import { focusOf } from "@/content/focus";
import { withEdits } from "@/content/lists";
import { isShown } from "@/content/sections";
import {
  contactFor,
  footerLocation,
  getOverrides,
  layoutFor,
} from "@/lib/site-content";
import { hiddenPages } from "@/lib/focus";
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
// keep the page short, and can be switched on at Admin > Pages > Home, as can sections of the
// Learning, About and platform pages.
// Each section shows a few items and links to a full page, so nothing is said twice:
//   /projects, /blog   the full lists (managed in the admin panel)
//   /projects/production-platform-on-hetzner   the platform in full
//   /learning          what I am building now, the full timeline and the Terraform journey
//   /about             where I've worked and why a doctor (in the menu, not repeated here)
export default async function HomePage() {
  const [o, hidden] = await Promise.all([getOverrides(), hiddenPages()]);
  const focus = focusOf(o);
  const layout = layoutFor("home", o);
  const platform = platformParts(o);
  const fromPlatform = (id: string) => (
    <section className="block">
      <div className="depth">{platform[id]}</div>
    </section>
  );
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
    tools: <ToolsStrip focus={focus} />,
    results: <Results />,
    work: (
      <Work
        content={withEdits("work", work, o)}
        items={[
          ...withEdits("projectCards", projectCards, o),
          ...withEdits("dataProjectCards", dataProjectCards, o),
        ]}
        more={
          hidden.includes("/projects")
            ? { label: seeAll.projects.label, href: tracks.data.href }
            : seeAll.projects
        }
      />
    ),
    platform: (
      <PlatformFeature
        content={withEdits("platformFeature", platformFeature, o)}
        proof={withEdits("platformProof", platformProof, o)}
      />
    ),
    timeline: (
      <Timeline
        // Without a Learning page to continue on, Home shows the whole timeline.
        limit={hidden.includes("/learning") ? undefined : 3}
        content={withEdits("timeline", timeline, o)}
      />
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
    // From the Learning page.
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
    journey: (
      <TerraformJourney
        content={withEdits("terraformJourney", terraformJourney, o)}
      />
    ),
    // From the About page.
    record: (
      <WorkRecord
        content={withEdits("record", record, o)}
        jobs={withEdits("experience", experience, o)}
        certs={withEdits("certifications", certifications, o)}
      />
    ),
    clinical: <Clinical content={withEdits("clinical", clinical, o)} />,
    // From the platform page.
    release: fromPlatform("release"),
    layers: fromPlatform("layers"),
    decisions: fromPlatform("decisions"),
    broke: fromPlatform("broke"),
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

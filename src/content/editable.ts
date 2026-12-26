/**
 * Which pieces of site text can be edited in the admin panel, and how they are found.
 *
 * The text itself lives in `portfolio.ts` (the default). An edit is stored in the
 * database as one row per field, keyed by its dotted path ("homeHero.intro",
 * "terraformJourney.steps.0.title"). `withOverrides` lays the edits over the defaults.
 * Links, addresses, logos and layout choices are not listed here. Lists whose items can be
 * added and removed (the timeline, active projects, jobs and so on) are in `lists.ts`.
 */
import {
  activeProjects,
  certifications,
  clinical,
  contact,
  experience,
  hero,
  homeHero,
  hostingStory,
  labsStory,
  newsletter,
  notFoundPage,
  patterns,
  patternsSection,
  pipeline,
  platformFeature,
  profile,
  record,
  terraformJourney,
  timeline,
  work,
} from "./portfolio";
import { focusCopy } from "./focus";
import {
  platformDecisions,
  platformIncidents,
  platformLayers,
  platformProof,
  platformRelease,
} from "./platform";

export type PageId =
  | "home"
  | "about"
  | "learning"
  | "platform"
  | "contact"
  | "focus"
  | "notFound"
  | "footer";

export interface EditableField {
  path: string;
  label: string;
  kind: "text" | "textarea";
  default: string;
}

export interface EditableGroup {
  title: string;
  fields: EditableField[];
}

export interface EditablePage {
  id: PageId;
  title: string;
  /** Where the page is on the live site. */
  href: string;
  description: string;
  groups: EditableGroup[];
}

/** Keys that hold links, layout choices, pictures or flags, never wording. */
const SKIP = new Set([
  "href",
  "formHref",
  "visual",
  "ok",
  "links",
  "tag",
  "lead",
  "year",
  "status",
  "image",
  "flow",
  "audience",
]);

/** The rows of a pattern's access-policy drawing are part of the picture, not wording. */
const SKIP_PATH = /^patterns\.\d+\.rows/;

const singular = (s: string) => (s.endsWith("s") ? s.slice(0, -1) : "Item");

const words = (s: string) =>
  s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

/** Collect every editable string under `value`, with a readable label. */
function walk(
  value: unknown,
  path: string,
  trail: string[],
  out: EditableField[],
  noun = "Item",
): void {
  if (SKIP_PATH.test(path)) return;
  if (value === "") return; // left out of the page on purpose
  if (typeof value === "string") {
    out.push({
      path,
      label: trail.join(" · "),
      kind: value.length > 90 ? "textarea" : "text",
      default: value,
    });
  } else if (Array.isArray(value)) {
    const name = trail.length ? singular(trail[trail.length - 1]) : noun;
    const base = trail.length ? trail.slice(0, -1) : trail;
    value.forEach((v, i) =>
      walk(v, `${path}.${i}`, [...base, `${name} ${i + 1}`], out),
    );
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (SKIP.has(k)) continue;
      walk(v, `${path}.${k}`, [...trail, words(k)], out);
    }
  }
}

/** The editable text under one root of the content file. */
function group(
  title: string,
  root: string,
  value: unknown,
  noun = "Item",
): EditableGroup {
  const fields: EditableField[] = [];
  const top =
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.entries(value)
      : [["", value] as [string, unknown]];
  if (Array.isArray(value)) walk(value, root, [], fields, noun);
  else
    for (const [k, v] of top) {
      if (SKIP.has(k)) continue;
      walk(v, `${root}.${k}`, [words(k)], fields);
    }
  return { title, fields };
}

const one = (title: string, path: string, text: string): EditableGroup => ({
  title,
  fields: [{ path, label: "Text", kind: "text", default: text }],
});

export const EDITABLE_PAGES: EditablePage[] = [
  {
    id: "home",
    title: "Home",
    href: "/",
    description:
      "The landing page: headline, intro, button labels, and the heading of each section.",
    groups: [
      group("Headline", "hero", {
        headlineStart: hero.headlineStart,
        headlineEmphasis: hero.headlineEmphasis,
        headlineEnd: hero.headlineEnd,
      }),
      one("Job title above the headline", "profile.role", profile.role),
      group("Intro and buttons", "homeHero", homeHero),
      group("Projects section", "work", {
        title: work.title,
        intro: work.intro,
      }),
      group("Platform section", "platformFeature", platformFeature),
      group("Newsletter", "newsletter", newsletter),
    ],
  },
  {
    id: "about",
    title: "About",
    href: "/about",
    description:
      "Where I have worked, what I hold, and why a doctor. Headings, jobs and certifications.",
    groups: [
      group("Record heading", "record", record),
      group("Why a doctor heading", "clinical", {
        ...clinical,
        rows: undefined,
      }),
    ],
  },
  {
    id: "learning",
    title: "Learning",
    href: "/learning",
    description:
      "What I am building now, the story of this site and the labs, the timeline, the Terraform journey and the patterns.",
    groups: [
      group("Active projects heading", "activeProjects", {
        ...activeProjects,
        items: undefined,
      }),
      group("Hosting heading", "hostingStory", {
        ...hostingStory,
        steps: undefined,
      }),
      group("Labs heading", "labsStory", {
        ...labsStory,
        steps: undefined,
        stats: undefined,
      }),
      group("Timeline heading", "timeline", {
        ...timeline,
        entries: undefined,
      }),
      group("Terraform journey heading", "terraformJourney", {
        ...terraformJourney,
        steps: undefined,
      }),
      group("Patterns heading", "patternsSection", patternsSection),
    ],
  },
  {
    id: "platform",
    title: "Production platform",
    href: "/projects/production-platform-on-hetzner",
    description:
      "The parts under the diagram on the platform's project page: figures, releases, layers, decisions and incidents. Its title and opening text are under Projects.",
    groups: [
      group("Figures note", "platformProof", { note: platformProof.note }),
      group("How a change goes live", "platformRelease", {
        ...platformRelease,
        rows: undefined,
      }),
      group("Run the pipeline", "pipeline", {
        ...pipeline,
        stages: undefined,
        failAt: undefined,
      }),
      group("What I built", "platformLayers", {
        ...platformLayers,
        items: undefined,
      }),
      group("Kubernetes decisions", "platformDecisions", {
        title: platformDecisions.title,
      }),
      group("Incidents", "platformIncidents", {
        title: platformIncidents.title,
      }),
    ],
  },
  {
    id: "contact",
    title: "Contact",
    href: "/#contact",
    description:
      "The closing section shown on the home page and the About page.",
    groups: [group("Contact section", "contact", contact)],
  },
  {
    id: "focus",
    title: "DevOps and data versions",
    href: "/",
    description:
      "The wording that changes when the site shows only one side. Choose the side at Site focus.",
    groups: [
      group("DevOps version", "focusCopy.cloud", focusCopy.cloud),
      group("Data version", "focusCopy.data", focusCopy.data),
    ],
  },
  {
    id: "notFound",
    title: "Page not found",
    href: "/page-not-found",
    description:
      "What people see at an address that doesn't exist. The page for a crash has fixed wording, so that it works even when the database is down.",
    groups: [group("Page not found", "notFoundPage", notFoundPage)],
  },
  {
    id: "footer",
    title: "Footer",
    href: "/cv",
    description: "Your location, shown at the bottom of every page.",
    groups: [one("Location", "profile.location", profile.location)],
  },
];

export const pageById = (id: string): EditablePage | undefined =>
  EDITABLE_PAGES.find((p) => p.id === id);

/** Every editable path on a page. */
export const pagePaths = (page: EditablePage): Set<string> =>
  new Set(page.groups.flatMap((g) => g.fields.map((f) => f.path)));

export const MAX_TEXT_LENGTH = 2000;

/**
 * These were edited one text at a time before they became lists. Those saved edits still count
 * until the list itself is saved.
 */
export const EARLIER: EditableGroup[] = [
  group("Jobs", "experience", experience, "Job"),
  group("Certifications", "certifications", certifications, "Certification"),
  group("Patterns", "patterns", patterns, "Pattern"),
  group("Terraform journey", "terraformJourney", {
    steps: terraformJourney.steps,
  }),
  group("Why a doctor", "clinical", { rows: clinical.rows }),
];

/** Every editable path on the site: the only paths an edit may ever change. */
const ALL_PATHS = new Set(
  [...EDITABLE_PAGES.flatMap((p) => p.groups), ...EARLIER].flatMap((g) =>
    g.fields.map((f) => f.path),
  ),
);

/**
 * A copy of `defaults` (the object at `root` in the content file) with the edited
 * strings from `overrides` laid over it. Only paths that already hold a string are
 * replaced, so an edit can never change the shape of the content.
 */
export function withOverrides<T>(
  root: string,
  defaults: T,
  overrides: Record<string, string>,
): T {
  const copy = JSON.parse(JSON.stringify(defaults)) as T;
  const prefix = `${root}.`;
  for (const [path, text] of Object.entries(overrides)) {
    if (!path.startsWith(prefix) || !ALL_PATHS.has(path)) continue;
    const parts = path.slice(prefix.length).split(".");
    let node: unknown = copy;
    for (const part of parts.slice(0, -1)) {
      node = (node as Record<string, unknown> | undefined)?.[part];
      if (node === undefined || node === null) break;
    }
    const last = parts[parts.length - 1];
    if (
      node &&
      typeof node === "object" &&
      typeof (node as Record<string, unknown>)[last] === "string"
    ) {
      (node as Record<string, unknown>)[last] = text;
    }
  }
  return copy;
}

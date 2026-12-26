/**
 * The site's focus: everything, only the DevOps side, or only the data side.
 *
 * It is set at Admin > Site focus (row "site.focus" in `site_content`), and a visitor who opens
 * /for/devops or /for/data gets that version whatever the setting is. `getOverrides()` puts the
 * one that applies into the edits every page already reads, so sections (`layoutFor`), lists and
 * wording (`withEdits`) follow it without each page having to know. Nothing is deleted.
 */
import { dataProjects, incidents, projectSlug, projects } from "./portfolio";

export type Focus = "both" | "cloud" | "data";
/** Which version of the site something belongs to; "both" is shown in each. */
export type Audience = Focus;

export const FOCUS_KEY = "site.focus";
export const MARKS_KEY = "site.marks";
export const VIEW_COOKIE = "site_view";

/** The last part of the two links, /for/<view>, and what each one shows. "all" clears it. */
export const VIEWS: Record<string, Focus> = {
  devops: "cloud",
  data: "data",
  all: "both",
};

export const isFocus = (v: unknown): v is Focus =>
  v === "both" || v === "cloud" || v === "data";

export const focusOf = (edits: Record<string, string>): Focus => {
  const v = edits[FOCUS_KEY];
  return isFocus(v) ? v : "both";
};

export const fits = (audience: Audience, focus: Focus): boolean =>
  focus === "both" || audience === "both" || audience === focus;

/** The wording that names a field, for the one-sided versions. Editable at Admin > Pages. */
export const focusCopy = {
  cloud: {
    role: "Platform and DevOps · medical doctor",
    headlineStart: "I build ",
    headlineEmphasis: "secure",
    headlineEnd: ", repeatable cloud systems.",
    intro:
      "I'm a medical doctor and engineer. I work architecture first, then build cloud infrastructure and run it in production.",
    contact: "Open to platform and DevOps engineering roles.",
    timelineTitle: "From medicine to platform engineering.",
    pageTitle: "Dr. Bamise Omolaso — Platform & DevOps Engineer",
    pageDescription:
      "Medical doctor and platform & DevOps engineer. Secure, repeatable infrastructure with Terraform, Kubernetes and CI/CD, documented in public.",
  },
  data: {
    role: "Data science and analytics · medical doctor",
    headlineStart: "I build ",
    headlineEmphasis: "models",
    headlineEnd: " and dashboards from raw data.",
    intro:
      "I'm a medical doctor who works with data. I clean data, compare models, and turn the results into dashboards and live apps.",
    contact: "Open to data science and data analytics roles.",
    timelineTitle: "From medicine to data.",
    pageTitle: "Dr. Bamise Omolaso — Data Science & Analytics",
    pageDescription:
      "Medical doctor working in data science and analytics. Dashboards, forecasting and machine-learning models, with live apps and code where public.",
  },
};

/** Where each of those texts goes: content root, then property. */
export const COPY_PLACES: Record<
  string,
  Record<string, keyof typeof focusCopy.cloud>
> = {
  profile: { role: "role" },
  hero: {
    headlineStart: "headlineStart",
    headlineEmphasis: "headlineEmphasis",
    headlineEnd: "headlineEnd",
  },
  homeHero: { intro: "intro" },
  contact: { body: "contact" },
  timeline: { title: "timelineTitle" },
};

/* Projects, blog posts and CVs live in their own tables, so their marks are kept in one row. */

export type MarkKind = "project" | "post" | "cv";
export const markKey = (kind: MarkKind, id: string) => `${kind}:${id}`;

const slugs = (items: { title: string }[]) =>
  new Set(items.map((i) => projectSlug(i.title)));
const CLOUD = slugs([...projects, ...incidents.items]);
const DATA = slugs(dataProjects);

/** The version something belongs to until it is marked: known projects by track, a CV by its name. */
export function defaultMark(
  kind: MarkKind,
  id: string,
  name: string,
): Audience {
  if (kind !== "cv") {
    if (CLOUD.has(id)) return "cloud";
    return DATA.has(id) ? "data" : "both";
  }
  const data = /\b(data|analy\w*)\b/i.test(name);
  const cloud = /\b(devops|platform|cloud|sre|kubernetes)\b/i.test(name);
  if (data === cloud) return "both";
  return data ? "data" : "cloud";
}

export function marksOf(
  edits: Record<string, string>,
): Record<string, Audience> {
  try {
    const value: unknown = JSON.parse(edits[MARKS_KEY] ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter((e): e is [string, Audience] =>
        isFocus(e[1]),
      ),
    );
  } catch {
    return {};
  }
}

/** Is this project, post or CV part of the version being shown? */
export function isInFocus(
  edits: Record<string, string>,
  kind: MarkKind,
  id: string,
  name = "",
): boolean {
  const focus = focusOf(edits);
  if (focus === "both") return true;
  const mark = marksOf(edits)[markKey(kind, id)] ?? defaultMark(kind, id, name);
  return fits(mark, focus);
}

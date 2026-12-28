/**
 * The lists whose items can be added, edited, hidden, moved and removed in the admin panel
 * (Admin > Pages): the timeline, active projects, jobs, certifications and so on.
 *
 * The default list is in the code. Once a list is saved in the admin, the whole list is kept as
 * one row in `site_content` (key "list.<id>", value JSON) and is used instead of the code's list.
 * "Reset to original" deletes the row. Every item is checked when it is saved and again when it
 * is read, so a bad row can never put an unsafe link on a page or break it.
 */
import { withOverrides, type PageId } from "./editable";
import {
  COPY_PLACES,
  fits,
  focusCopy,
  focusOf,
  isFocus,
  type Audience,
} from "./focus";
import {
  platformDecisions,
  platformIncidents,
  platformLayers,
  platformProof,
  platformRelease,
} from "./platform";
import {
  activeProjects,
  certifications,
  clinical,
  dataProjectCards,
  experience,
  hostingStory,
  labsStory,
  patterns,
  projectCards,
  terraformJourney,
  timeline,
} from "./portfolio";

export interface ListField {
  /** Where the value sits in an item; "link.href" is the href inside link. */
  key: string;
  label: string;
  kind: "text" | "textarea" | "select" | "switch" | "words" | "link" | "image";
  options?: string[];
  /** What a choice is called in the admin, when the stored word is not readable. */
  optionLabels?: Record<string, string>;
  optional?: boolean;
  help?: string;
}

export interface ListDef {
  id: string;
  page: PageId;
  title: string;
  /** What one item is called, for the Add button. */
  noun: string;
  /** The content object the list belongs to, and the property that holds it ("" = the object is the list). */
  root: string;
  prop: string;
  defaults: readonly unknown[];
  /** The field shown as the item's name. */
  name: string;
  fields: ListField[];
  /** Kept oldest first in storage, but shown newest first in the admin. */
  newestFirst?: boolean;
  /** The version of the site an item belongs to until the admin chooses, and how the admin names that. */
  auto?: { label: string; of: (item: FlatItem) => Audience };
}

/** An item as the admin edits it: one flat record, plus whether it is hidden. */
export type FlatItem = Record<string, string | boolean>;

const text = (key: string, label: string, more: Partial<ListField> = {}) =>
  ({ key, label, kind: "text", ...more }) as ListField;
const long = (key: string, label: string, more: Partial<ListField> = {}) =>
  ({ key, label, kind: "textarea", ...more }) as ListField;

const button: ListField[] = [
  text("link.label", "Button text", { optional: true }),
  {
    key: "link.href",
    label: "Button link",
    kind: "link",
    optional: true,
    help: "A page of this site (/projects/...) or a full https:// address.",
  },
];
const stat = [text("value", "Figure"), text("label", "What it means")];
const pair = [text("from", "Left side"), long("to", "Right side")];

/** A project card's status tag. */
const STATUS = ["Live", "Built", "In progress", "Learning lab"];
const card: ListField[] = [
  text("title", "Title"),
  { key: "status", label: "Tag", kind: "select", options: STATUS },
  {
    key: "featured",
    label: "Show on Home",
    kind: "switch",
    optional: true,
    help: "Every card is on the Data or Cloud page. Home shows only the ones switched on here.",
  },
  long("body", "Description"),
  {
    key: "flow",
    label: "Steps",
    kind: "words",
    optional: true,
    help: "Separate with commas: Visitor, Cloudflare, Next.js.",
  },
  {
    key: "stack",
    label: "Tools",
    kind: "words",
    help: "Separate with commas.",
  },
  text("links.0.label", "Button text", { optional: true }),
  {
    key: "links.0.href",
    label: "Button link",
    kind: "link",
    optional: true,
    help: "A page of this site (/projects/...) or a full https:// address.",
  },
  text("note", "Small note", {
    optional: true,
    help: "For example: Private repository.",
  }),
];

export const LISTS: ListDef[] = [
  {
    id: "cloudCards",
    page: "home",
    title: "Project cards: DevOps",
    noun: "project",
    root: "projectCards",
    prop: "",
    defaults: projectCards,
    name: "title",
    fields: card,
    auto: { label: "DevOps version", of: () => "cloud" },
  },
  {
    id: "dataCards",
    page: "home",
    title: "Project cards: data",
    noun: "project",
    root: "dataProjectCards",
    prop: "",
    defaults: dataProjectCards,
    name: "title",
    fields: card,
    auto: { label: "Data version", of: () => "data" },
  },
  {
    id: "timeline",
    page: "learning",
    title: "Timeline entries",
    noun: "entry",
    root: "timeline",
    prop: "entries",
    defaults: timeline.entries,
    name: "title",
    newestFirst: true,
    auto: {
      label: "Automatic, from the tag",
      of: ({ tag }) =>
        tag === "Cloud" ? "cloud" : tag === "Data" ? "data" : "both",
    },
    fields: [
      text("title", "Title"),
      text("when", "Dates", { help: "For example: Oct 2026 to now." }),
      text("year", "Year it goes under", { help: "Four digits." }),
      {
        key: "tag",
        label: "Tag",
        kind: "select",
        options: ["Medicine", "Data", "Cloud", "Study"],
      },
      long("body", "Description", { optional: true }),
      ...button,
    ],
  },
  {
    id: "activeProjects",
    page: "learning",
    title: "Active projects",
    noun: "project",
    root: "activeProjects",
    prop: "items",
    defaults: activeProjects.items,
    name: "title",
    fields: [
      text("title", "Title"),
      {
        key: "status",
        label: "Status",
        kind: "select",
        options: STATUS,
      },
      long("body", "Description"),
      {
        key: "lead",
        label: "Large card with the platform's figures",
        kind: "switch",
        optional: true,
      },
      {
        key: "image.src",
        label: "Picture",
        kind: "image",
        optional: true,
        help: "Upload it in Media, then paste its address here. Best at 1280 by 720.",
      },
      text("image.alt", "What the picture shows", { optional: true }),
      {
        key: "flow",
        label: "Steps",
        kind: "words",
        optional: true,
        help: "Separate with commas: Client, Go, OpenAI API.",
      },
      ...button,
      text("note", "Small note", {
        optional: true,
        help: "For example: Not published yet.",
      }),
    ],
  },
  {
    id: "hostingSteps",
    page: "learning",
    title: "Hosting steps",
    noun: "step",
    root: "hostingStory",
    prop: "steps",
    defaults: hostingStory.steps,
    name: "title",
    fields: [
      text("title", "Title"),
      text("when", "Dates"),
      long("body", "Description"),
      text("concept", "Label"),
    ],
  },
  {
    id: "labsSteps",
    page: "learning",
    title: "How the labs are built: steps",
    noun: "step",
    root: "labsStory",
    prop: "steps",
    defaults: labsStory.steps,
    name: "from",
    fields: pair,
  },
  {
    id: "labsStats",
    page: "learning",
    title: "DevOps lab figures",
    noun: "figure",
    root: "labsStory",
    prop: "stats",
    defaults: labsStory.stats,
    name: "value",
    fields: stat,
  },
  {
    id: "experience",
    page: "about",
    title: "Jobs",
    noun: "job",
    root: "experience",
    prop: "",
    defaults: experience,
    name: "title",
    fields: [
      text("title", "Job title"),
      text("when", "Dates"),
      text("org", "Organisation"),
      long("description", "Description"),
    ],
  },
  {
    id: "certifications",
    page: "about",
    title: "Certifications",
    noun: "certification",
    root: "certifications",
    prop: "",
    defaults: certifications,
    name: "name",
    fields: [
      text("name", "Name"),
      text("year", "Year", { help: "Four digits." }),
    ],
  },
  {
    id: "platformStats",
    page: "platform",
    title: "Figures",
    noun: "figure",
    root: "platformProof",
    prop: "stats",
    defaults: platformProof.stats,
    name: "value",
    fields: stat,
  },
  {
    id: "platformRelease",
    page: "platform",
    title: "How a change goes live",
    noun: "step",
    root: "platformRelease",
    prop: "rows",
    defaults: platformRelease.rows,
    name: "from",
    fields: pair,
  },
  {
    id: "platformLayers",
    page: "platform",
    title: "What I built",
    noun: "layer",
    root: "platformLayers",
    prop: "items",
    defaults: platformLayers.items,
    name: "title",
    fields: [
      text("title", "Title"),
      long("body", "Description"),
      {
        key: "tools",
        label: "Tools",
        kind: "words",
        help: "Separate with commas.",
      },
      { key: "href", label: "Guide link", kind: "link" },
    ],
  },
  {
    id: "terraformSteps",
    page: "learning",
    title: "Terraform journey: steps",
    noun: "step",
    root: "terraformJourney",
    prop: "steps",
    defaults: terraformJourney.steps,
    name: "title",
    fields: [
      text("title", "Title"),
      text("when", "When", { help: "For example: Challenge · Week 1." }),
      long("body", "Description"),
      text("concept", "What it taught", { help: "Shown as a small tag." }),
      {
        key: "href",
        label: "Code link",
        kind: "link",
        optional: true,
        help: "A page of this site (/projects/...) or a full https:// address.",
      },
    ],
  },
  {
    id: "patterns",
    page: "learning",
    title: "Patterns",
    noun: "pattern",
    root: "patterns",
    prop: "",
    defaults: patterns,
    name: "title",
    fields: [
      text("title", "Title"),
      long("body", "Description"),
      text("usedIn", "Used in"),
      {
        key: "visual",
        label: "Drawing",
        kind: "select",
        options: [
          "none",
          "three-tier",
          "iam",
          "oidc",
          "environments",
          "secrets",
          "defence",
        ],
        optionLabels: {
          none: "No drawing",
          "three-tier": "Three layers",
          iam: "Allowed and denied access",
          oidc: "GitHub to AWS sign-in",
          environments: "Three environments",
          secrets: "Secrets at start-up",
          defence: "Checks in front of the site",
        },
        help: "The words inside a drawing can't be changed here.",
      },
    ],
  },
  {
    id: "clinicalRows",
    page: "about",
    title: "Why a doctor: habits",
    noun: "habit",
    root: "clinical",
    prop: "rows",
    defaults: clinical.rows,
    name: "from",
    fields: [text("from", "In medicine"), long("to", "In operations")],
  },
  {
    id: "platformDecisions",
    page: "platform",
    title: "Kubernetes decisions",
    noun: "decision",
    root: "platformDecisions",
    prop: "rows",
    defaults: platformDecisions.rows,
    name: "from",
    fields: pair,
  },
  {
    id: "platformIncidents",
    page: "platform",
    title: "Incidents",
    noun: "incident",
    root: "platformIncidents",
    prop: "items",
    defaults: platformIncidents.items,
    name: "title",
    fields: [
      text("title", "Title"),
      long("happened", "What happened"),
      long("found", "Cause"),
      long("fixed", "Fix"),
      { key: "href", label: "Notes link", kind: "link" },
    ],
  },
];

export const listKey = (id: string) => `list.${id}`;
/** Where the edits to one text of a list were kept before it became a list. */
export const earlierPrefix = (l: ListDef) =>
  l.prop ? `${l.root}.${l.prop}.` : `${l.root}.`;
export const listsOf = (page: string) => LISTS.filter((l) => l.page === page);

export const MAX_ITEMS = 60;
const MAX_LENGTH = { text: 200, textarea: 1000, words: 300, link: 500 };

const LINK = /^(\/(?![/\\])[^\s\\]*|https:\/\/[^\s\\/]+[^\s\\]*)$/;
/** Pictures must come from this site or its Media library: the only places next/image may load. */
const PICTURE =
  /^(\/(?!\/)|https:\/\/media\.oluwabamiseomolaso\.com\.ng\/)[\w./%-]+$/;

/** Commas separate words, except inside a number such as 183,412. */
const splitWords = (s: string) =>
  s
    .split(/(?<!\d),|,(?!\d)/)
    .map((w) => w.trim())
    .filter(Boolean);

/** Check one item. Gives back only the known fields, or a message that says what to fix. */
export function checkItem(
  def: ListDef,
  raw: unknown,
): { item: FlatItem } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return { error: "This is not a list item" };
  const input = raw as Record<string, unknown>;
  const item: FlatItem = {};
  for (const f of def.fields) {
    const value = input[f.key];
    if (f.kind === "switch") {
      if (value === true) item[f.key] = true;
      continue;
    }
    const clean =
      typeof value === "string"
        ? value
            // eslint-disable-next-line no-control-regex
            .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
            .trim()
        : "";
    if (!clean) {
      if (f.optional) continue;
      return { error: `"${f.label}" is empty` };
    }
    const max =
      f.kind === "textarea"
        ? MAX_LENGTH.textarea
        : f.kind === "words"
          ? MAX_LENGTH.words
          : f.kind === "link" || f.kind === "image"
            ? MAX_LENGTH.link
            : MAX_LENGTH.text;
    if (clean.length > max)
      return { error: `"${f.label}" is longer than ${max} characters` };
    if (f.kind === "select" && !f.options?.includes(clean))
      return { error: `"${f.label}" must be one of the choices` };
    if (f.kind === "link" && !LINK.test(clean))
      return {
        error: `"${f.label}" must start with / or https://`,
      };
    if (f.kind === "image" && (!PICTURE.test(clean) || clean.includes("..")))
      return { error: `"${f.label}" must be an address from Media` };
    if (f.kind === "words" && splitWords(clean).length === 0)
      return { error: `"${f.label}" is empty` };
    if (f.key === "year" && !/^\d{4}$/.test(clean))
      return { error: `"${f.label}" must be four digits` };
    item[f.key] = clean;
  }
  for (const [a, b] of [
    ["link.label", "link.href"],
    ["image.src", "image.alt"],
    ["links.0.label", "links.0.href"],
  ]) {
    if (Boolean(item[a]) === Boolean(item[b])) continue;
    const label = (k: string) => def.fields.find((f) => f.key === k)?.label;
    return {
      error: `Fill in both "${label(a)}" and "${label(b)}", or neither`,
    };
  }
  if (input.hidden === true) item.hidden = true;
  if (input.audience) {
    if (!isFocus(input.audience))
      return { error: "Choose which version of the site it belongs to" };
    item.audience = input.audience;
  }
  return { item };
}

/** An item from the code, as the flat record the admin edits. */
export function toFlat(def: ListDef, item: unknown): FlatItem {
  const flat: FlatItem = {};
  for (const f of def.fields) {
    const value = f.key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        item,
      );
    if (Array.isArray(value)) flat[f.key] = value.join(", ");
    else if (value === true) flat[f.key] = true;
    else if (typeof value === "string" && value) flat[f.key] = value;
  }
  const audience = (item as { audience?: unknown } | null)?.audience;
  if (isFocus(audience)) flat.audience = audience;
  if ((item as { hidden?: unknown } | null)?.hidden === true)
    flat.hidden = true;
  return flat;
}

/** The flat record, back in the shape the page's component expects. */
function toItem(def: ListDef, flat: FlatItem): unknown {
  const item: Record<string, unknown> = {};
  for (const f of def.fields) {
    const value = flat[f.key];
    if (value === undefined) continue;
    const parts = f.key.split(".");
    const last = parts.pop() as string;
    // "link.href" is the href inside link; "links.0.href" the href of the first of a list.
    let node = item;
    parts.forEach((part, i) => {
      node[part] ??= /^\d+$/.test(parts[i + 1] ?? "") ? [] : {};
      node = node[part] as Record<string, unknown>;
    });
    node[last] = f.kind === "words" ? splitWords(String(value)) : value;
  }
  if (flat.audience) item.audience = flat.audience;
  return item;
}

/** The saved list, or null when nothing usable is saved (the list in the code is used then). */
function savedList(
  def: ListDef,
  overrides: Record<string, string>,
): FlatItem[] | null {
  const stored = overrides[listKey(def.id)];
  if (!stored) return null;
  try {
    const value: unknown = JSON.parse(stored);
    if (!Array.isArray(value)) return null;
    const items = value.flatMap((raw) => {
      const checked = checkItem(def, raw);
      return "item" in checked ? [checked.item] : [];
    });
    return items.some((i) => !i.hidden) ? items : null;
  } catch {
    return null;
  }
}

/** The list as the admin shows it, hidden items included. */
export function listForAdmin(
  def: ListDef,
  overrides: Record<string, string>,
): { items: FlatItem[]; edited: boolean } {
  const saved = savedList(def, overrides);
  // Some lists could be edited one text at a time before; those edits still count.
  const base = def.prop
    ? withOverrides(def.root, { [def.prop]: def.defaults }, overrides)[def.prop]
    : withOverrides(def.root, def.defaults, overrides);
  const earlier = Object.keys(overrides).some((k) =>
    k.startsWith(earlierPrefix(def)),
  );
  const items = saved ?? base.map((i) => toFlat(def, i));
  return {
    items: def.newestFirst ? [...items].reverse() : items,
    edited: saved !== null || earlier,
  };
}

/** Check a whole list sent by the admin, and put it in storage order. */
export function checkList(
  def: ListDef,
  raw: unknown[],
): { items: FlatItem[] } | { error: string } {
  if (raw.length > MAX_ITEMS)
    return { error: `${def.title}: no more than ${MAX_ITEMS} items` };
  const items: FlatItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const checked = checkItem(def, raw[i]);
    if ("error" in checked)
      return { error: `${def.title}, item ${i + 1}: ${checked.error}` };
    items.push(checked.item);
  }
  if (!items.some((i) => !i.hidden))
    return {
      error: `${def.title}: keep at least one item shown. To hide them all, turn the section off`,
    };
  return { items: def.newestFirst ? items.reverse() : items };
}

const audienceFor = (def: ListDef, item: FlatItem): Audience =>
  isFocus(item.audience) ? item.audience : (def.auto?.of(item) ?? "both");

/**
 * The content at `root` with the admin's text edits and saved lists laid over it, and only what
 * belongs to the version of the site being shown.
 */
export function withEdits<T>(
  root: string,
  defaults: T,
  overrides: Record<string, string>,
): T {
  let content: unknown = withOverrides(root, defaults, overrides);
  const focus = focusOf(overrides);
  if (focus !== "both" && COPY_PLACES[root]) {
    const copy = withOverrides("focusCopy", focusCopy, overrides)[focus];
    const texts = Object.entries(COPY_PLACES[root])
      .filter(([prop]) => prop in (content as object))
      .map(([prop, key]) => [prop, copy[key]]);
    content = { ...(content as object), ...Object.fromEntries(texts) };
  }
  for (const def of LISTS) {
    if (def.root !== root) continue;
    const saved = savedList(def, overrides);
    const shown = (i: FlatItem) =>
      !i.hidden && fits(audienceFor(def, i), focus);
    const current = def.prop
      ? (content as Record<string, unknown>)[def.prop]
      : content;
    if (!saved && !Array.isArray(current)) continue;
    const items = saved
      ? saved.filter(shown).map((i) => toItem(def, i))
      : (current as unknown[]).filter((i) => shown(toFlat(def, i)));
    content = def.prop ? { ...(content as object), [def.prop]: items } : items;
  }
  return content as T;
}

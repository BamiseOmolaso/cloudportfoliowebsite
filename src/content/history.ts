/**
 * What a save in the admin changed, in words a person can read. A change holds the stored value
 * before and after; null means "no edit", so the text in the code was showing.
 */
import { EARLIER, EDITABLE_PAGES } from "./editable";
import { FOCUS_KEY, MARKS_KEY, focusOf, marksOf } from "./focus";
import {
  LISTS,
  checkList,
  earlierPrefix,
  listForAdmin,
  listKey,
  type FlatItem,
  type ListDef,
} from "./lists";
import {
  PAGE_KEYS,
  SECTIONS,
  audienceOf,
  layoutKey,
  resolveSections,
} from "./sections";

/** What a save can belong to: the pages at Admin > Pages, and the Site focus screen. */
export const PLACES = [
  { id: "site", title: "Site focus" },
  ...EDITABLE_PAGES.map(({ id, title }) => ({ id: id as string, title })),
];

export interface Change {
  key: string;
  before: string | null;
  after: string | null;
}
export interface ReadableChange {
  label: string;
  /** Only what differs. Both empty means that only the order changed. */
  before: string[];
  after: string[];
}

const VERSION = {
  both: "both versions",
  cloud: "DevOps version",
  data: "data version",
};
const FOCUS = { both: "Both", cloud: "DevOps only", data: "Data only" };

const fields = new Map(
  [...EDITABLE_PAGES.flatMap((p) => p.groups), ...EARLIER].flatMap((g) =>
    g.fields.map(
      (f) =>
        [f.path, { label: `${g.title}: ${f.label}`, text: f.default }] as const,
    ),
  ),
);
const listOf = (key: string) => LISTS.find((l) => listKey(l.id) === key);
/** The saved list that is now used instead of this earlier edit to one text, if there is one. */
export const replacedBy = (key: string) => {
  const def = LISTS.find((l) => key.startsWith(earlierPrefix(l)));
  return def && listKey(def.id);
};
const pageOf = (key: string) => PAGE_KEYS.find((p) => layoutKey(p) === key);

const onlyIn = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));
const differ = (label: string, a: string[], b: string[]): ReadableChange => ({
  label,
  before: onlyIn(a, b),
  after: onlyIn(b, a),
});

/** An item's name alone when it was added or removed, or the fields that differ when it was edited. */
function listLines(def: ListDef, items: FlatItem[], others: FlatItem[]) {
  const name = (i: FlatItem) => String(i[def.name] ?? "");
  return items.flatMap((item) => {
    const other = others.find((o) => name(o) === name(item));
    const off = item.hidden === true;
    if (!other) return [name(item) + (off ? " (off)" : "")];
    const lines = def.fields
      .filter((f) => (item[f.key] ?? "") !== (other[f.key] ?? ""))
      .map((f) => {
        const v = item[f.key];
        const text = typeof v === "boolean" ? (v ? "yes" : "no") : v;
        return `${name(item)}, ${f.label.toLowerCase()}: ${text || "empty"}`;
      });
    if (off !== (other.hidden === true))
      lines.push(`${name(item)}: ${off ? "off" : "on"}`);
    if ((item.audience ?? "") !== (other.audience ?? ""))
      lines.push(
        `${name(item)}: ${VERSION[item.audience as keyof typeof VERSION] ?? "usual version"}`,
      );
    return lines;
  });
}

/** `stored` is what is saved now: a list's first save replaced the edits made one text at a time. */
export function describeChange(
  { key, before, after }: Change,
  stored: Record<string, string> = {},
): ReadableChange {
  const field = fields.get(key);
  if (field)
    return {
      label: field.label,
      before: [before ?? field.text],
      after: [after ?? field.text],
    };
  const def = listOf(key);
  if (def) {
    const items = (v: string | null) =>
      listForAdmin(def, v === null ? { ...stored, [key]: "" } : { [key]: v })
        .items;
    const [a, b] = [items(before), items(after)];
    return {
      label: def.title,
      before: listLines(def, a, b),
      after: listLines(def, b, a),
    };
  }
  const page = pageOf(key);
  if (page) {
    const lines = (v: string | null) =>
      resolveSections(page, v ?? undefined).map((s) => {
        const label = SECTIONS[page].find((d) => d.id === s.id)?.label ?? s.id;
        return `${label}: ${s.visible ? "on" : "off"}, ${VERSION[s.audience ?? audienceOf(page, s.id)]}`;
      });
    return differ("Sections on this page", lines(before), lines(after));
  }
  const edits = (v: string | null): Record<string, string> =>
    v === null ? {} : { [key]: v };
  if (key === FOCUS_KEY)
    return {
      label: "What everyone sees",
      before: [FOCUS[focusOf(edits(before))]],
      after: [FOCUS[focusOf(edits(after))]],
    };
  if (key === MARKS_KEY) {
    const lines = (v: string | null) =>
      Object.entries(marksOf(edits(v))).map(([k, a]) => `${k}: ${VERSION[a]}`);
    return differ(
      "Versions of projects, posts and CVs",
      lines(before),
      lines(after),
    );
  }
  return {
    label: `${key} (no longer on the site)`,
    before: [before ?? ""],
    after: [after ?? ""],
  };
}

/** Can this value still be used? The site may have changed since it was saved. */
export function fitsSite(key: string, value: string | null): boolean {
  const def = listOf(key);
  const known =
    fields.has(key) ||
    Boolean(def) ||
    Boolean(pageOf(key)) ||
    key === FOCUS_KEY ||
    key === MARKS_KEY;
  if (!known) return false;
  if (value === null || !def) return true;
  try {
    const items: unknown = JSON.parse(value);
    return Array.isArray(items) && !("error" in checkList(def, items));
  } catch {
    return false;
  }
}

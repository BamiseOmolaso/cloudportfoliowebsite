/**
 * Find a piece of the site's text in the admin. A result says where the text is and links straight
 * to its box: `find` in the address is the id of that box on the page editor.
 */
import { EDITABLE_PAGES } from "./editable";
import { LISTS, listForAdmin } from "./lists";
import { SECTIONS, isPageKey } from "./sections";

export interface Found {
  /** Where it is: "Learning · Patterns". */
  place: string;
  title: string;
  /** The part of the text around the words, when they are not in the title. */
  text: string;
  href: string;
}
/** A project or blog post, which are kept in the database and edited on their own screens. */
export interface Entry {
  place: string;
  title: string;
  texts: string[];
  href: string;
}

export const MIN_QUERY = 2;
const MAX_FOUND = 30;

/** "Three-tier" and "three tier" are the same, and capitals do not matter. */
const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[-–\s]/g, " ");

/** The text around the words, short enough for one result. */
function around(text: string, query: string): string {
  const all = plain(text);
  const at = [query, ...query.split(" ")]
    .map((w) => all.indexOf(w))
    .find((i) => i >= 0);
  if (text.length <= 120) return text;
  const from = Math.max(0, (at ?? 0) - 40);
  const cut = text.slice(from, from + 120).trim();
  return `${from > 0 ? "…" : ""}${cut}${from + 120 < text.length ? "…" : ""}`;
}

export function searchSite(
  raw: string,
  overrides: Record<string, string>,
  entries: Entry[] = [],
): Found[] {
  const query = plain(raw).replace(/ +/g, " ").trim();
  if (query.length < MIN_QUERY) return [];
  const words = query.split(" ");
  const has = (s: string) => {
    const p = plain(s);
    return words.every((w) => p.includes(w));
  };
  // Lower comes first: the exact words in a title, in a text, all the words, then only a label.
  const rank = (title: string, text: string, label: string): number => {
    if (plain(title).includes(query)) return 0;
    if (plain(text).includes(query)) return 1;
    if (has(`${title} ${text}`)) return 2;
    return has(`${label} ${title} ${text}`) ? 3 : -1;
  };

  const found: (Found & { rank: number })[] = [];
  const add = (r: number, result: Found) => {
    if (r >= 0) found.push({ rank: r, ...result });
  };

  for (const page of EDITABLE_PAGES) {
    const at = (id: string) =>
      `/admin/pages/${page.id}?find=${encodeURIComponent(id)}`;

    for (const def of LISTS.filter((l) => l.page === page.id)) {
      const place = `${page.title} · ${def.title}`;
      listForAdmin(def, overrides).items.forEach((item, i) => {
        const title = String(item[def.name] ?? "");
        const boxes = def.fields.filter((f) =>
          ["text", "textarea", "words"].includes(f.kind),
        );
        const value = (key: string) => String(item[key] ?? "");
        const text = boxes.map((f) => value(f.key)).join(" ");
        // The box that holds the words, or the item's name.
        const box =
          boxes.find((f) => plain(value(f.key)).includes(query)) ??
          boxes.find((f) => has(value(f.key)));
        add(rank(title, text, place), {
          place: item.hidden ? `${place} (off)` : place,
          title,
          text:
            box && box.key !== def.name ? around(value(box.key), query) : "",
          href: at(`list-${def.id}-${i}-${box?.key ?? def.name}`),
        });
      });
    }

    for (const group of page.groups)
      for (const f of group.fields) {
        const text = overrides[f.path] ?? f.default;
        const place = `${page.title} · ${group.title}`;
        add(rank("", text, `${place} ${f.label}`), {
          place,
          title: f.label,
          text: around(text, query),
          href: at(`f-${f.path}`),
        });
      }

    if (isPageKey(page.id))
      for (const s of SECTIONS[page.id]) {
        const r = rank(s.label, "", `${page.title} section`);
        add(r, {
          place: `${page.title} · Sections on this page`,
          title: s.label,
          text: "Turn it on or off, or move it.",
          href: at(`section-${s.id}`),
        });
      }
  }

  for (const e of entries) {
    const text = e.texts.join(" ");
    add(rank(e.title, text, e.place), {
      place: e.place,
      title: e.title,
      text: has(e.title) ? "" : around(text, query),
      href: e.href,
    });
  }

  return found
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_FOUND)
    .map(({ place, title, text, href }) => ({ place, title, text, href }));
}

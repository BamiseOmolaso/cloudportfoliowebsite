import {
  LISTS,
  checkItem,
  checkList,
  listForAdmin,
  listKey,
  toFlat,
  withEdits,
} from "@/content/lists";
import { pageById, withOverrides } from "@/content/editable";
import { PAGE_KEYS } from "@/content/sections";
import { activeProjects, experience, timeline } from "@/content/portfolio";

const def = (id: string) => LISTS.find((l) => l.id === id)!;
const entry = {
  title: "New course",
  when: "Jan 2027",
  year: "2027",
  tag: "Study",
};
const save = (id: string, items: unknown[]) => ({
  [listKey(id)]: JSON.stringify(items),
});

describe("the lists", () => {
  it("each belong to an editable page and have their own id", () => {
    expect(new Set(LISTS.map((l) => l.id)).size).toBe(LISTS.length);
    for (const l of LISTS) {
      expect(pageById(l.page)).toBeDefined();
      expect(l.fields.some((f) => f.key === l.name)).toBe(true);
    }
  });

  it.each(LISTS.map((l) => [l.id, l] as const))(
    "%s: saving the list unchanged changes nothing on the page",
    (_id, l) => {
      const flat = l.defaults.map((i) => toFlat(l, i));
      const checked = checkList({ ...l, newestFirst: false }, flat);
      expect(checked).toEqual({ items: flat });
      const content = l.prop ? { [l.prop]: l.defaults } : l.defaults;
      const shown = (edits: Record<string, string>) => {
        const out = withEdits<unknown>(l.root, content, edits);
        return (
          (l.prop ? (out as Record<string, unknown>)[l.prop] : out) as unknown[]
        ).map((i) => toFlat(l, i));
      };
      // Items that are off in the code stay off, saved or not.
      const visible = flat.filter((i) => !i.hidden);
      expect(shown(save(l.id, flat))).toEqual(visible);
      expect(shown({})).toEqual(visible);
    },
  );
});

describe("every page made of sections", () => {
  it.each(PAGE_KEYS)("%s can be managed in the admin", (page) => {
    expect(pageById(page)).toBeDefined();
  });
});

describe("checkItem", () => {
  const t = def("timeline");
  it("accepts a good item and drops unknown fields", () => {
    expect(checkItem(t, { ...entry, extra: "x" })).toEqual({ item: entry });
  });
  it.each([
    ["a missing title", { ...entry, title: " " }],
    ["a tag that is not a choice", { ...entry, tag: "Other" }],
    ["a year that is not a year", { ...entry, year: "next" }],
    ["a button with no link", { ...entry, "link.label": "Go" }],
    ["text that is too long", { ...entry, title: "x".repeat(201) }],
    ["something that is not an item", "x"],
  ])("refuses %s", (_n, raw) => {
    expect(checkItem(t, raw)).toHaveProperty("error");
  });
  it.each([
    "javascript:alert(1)",
    "//evil.example",
    "/\\evil.example",
    "http://example.com",
    "data:text/html,x",
    "https://",
  ])("refuses the link %s", (href) => {
    expect(
      checkItem(t, { ...entry, "link.label": "Go", "link.href": href }),
    ).toHaveProperty("error");
  });
  it.each(["/projects/x", "/learning#labs", "https://example.com/a?b=1"])(
    "accepts the link %s",
    (href) => {
      expect(
        checkItem(t, { ...entry, "link.label": "Go", "link.href": href }),
      ).toHaveProperty("item");
    },
  );
  it("only takes pictures from this site or its Media library", () => {
    const p = { title: "A", status: "Live", body: "B", "image.alt": "C" };
    const check = (src: string) =>
      checkItem(def("activeProjects"), { ...p, "image.src": src });
    expect(check("/images/learning/labs.webp")).toHaveProperty("item");
    expect(check("https://example.com/a.png")).toHaveProperty("error");
    expect(check("//example.com/a.png")).toHaveProperty("error");
    expect(check("/images/../secret.png")).toHaveProperty("error");
  });
});

describe("checkList", () => {
  it("needs one item shown, and names the item that is wrong", () => {
    expect(checkList(def("timeline"), [])).toHaveProperty("error");
    expect(
      checkList(def("timeline"), [{ ...entry, hidden: true }]),
    ).toHaveProperty("error");
    expect(checkList(def("timeline"), [entry, { ...entry, year: "" }])).toEqual(
      {
        error: 'Timeline entries, item 2: "Year it goes under" is empty',
      },
    );
  });
  it("refuses a list that is too long", () => {
    expect(checkList(def("timeline"), Array(61).fill(entry))).toHaveProperty(
      "error",
    );
  });
});

describe("withEdits", () => {
  it("shows an added entry, in the order the admin sees, and leaves hidden ones out", () => {
    const { items } = listForAdmin(def("timeline"), {});
    expect(items[0].title).toBe(timeline.entries.at(-1)?.title);
    const checked = checkList(def("timeline"), [
      entry,
      { ...items[0], hidden: true },
      ...items.slice(1),
    ]);
    if ("error" in checked) throw new Error(checked.error);
    const o = save("timeline", checked.items);
    const out = withEdits("timeline", timeline, o);
    expect(out.entries.at(-1)).toEqual(entry);
    expect(out.entries).toHaveLength(timeline.entries.length);
    expect(out.entries.map((e) => e.title)).not.toContain(items[0].title);
    const admin = listForAdmin(def("timeline"), o);
    expect(admin.edited).toBe(true);
    expect(admin.items[1].hidden).toBe(true);
  });

  it("keeps the heading edits next to a saved list", () => {
    const out = withEdits("activeProjects", activeProjects, {
      "activeProjects.title": "Now",
      ...save("activeProjects", [
        { title: "A", status: "Live", body: "B", flow: "One, Two" },
      ]),
    });
    expect(out.title).toBe("Now");
    expect(out.items).toEqual([
      { title: "A", status: "Live", body: "B", flow: ["One", "Two"] },
    ]);
  });

  it("falls back to the code for a broken row, and drops an unsafe item", () => {
    for (const bad of ["not json", "{}", "[]", '[{"title":"x"}]'])
      expect(
        withEdits("timeline", timeline, { [listKey("timeline")]: bad }),
      ).toEqual(timeline);
    const unsafe = {
      ...entry,
      "link.label": "Go",
      "link.href": "javascript:alert(1)",
    };
    expect(
      withEdits("timeline", timeline, save("timeline", [entry, unsafe]))
        .entries,
    ).toEqual([entry]);
  });

  it("still uses earlier edits to one job until the list is saved", () => {
    const o = { "experience.0.title": "Edited before" };
    expect(withOverrides("experience", experience, o)[0].title).toBe(
      "Edited before",
    );
    expect(listForAdmin(def("experience"), o).items[0].title).toBe(
      "Edited before",
    );
  });
});

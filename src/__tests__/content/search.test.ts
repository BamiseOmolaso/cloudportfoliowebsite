import { MIN_QUERY, searchSite } from "@/content/search";
import { EARLIER, pageById } from "@/content/editable";
import {
  LISTS,
  checkList,
  listForAdmin,
  listKey,
  toFlat,
  withEdits,
} from "@/content/lists";
import { describeChange, replacedBy } from "@/content/history";
import { patterns, terraformJourney } from "@/content/portfolio";

const def = (id: string) => LISTS.find((l) => l.id === id)!;

describe("searchSite", () => {
  it.each(["three-tier arch", "Three tier ARCH", "  three  tier arch "])(
    "finds the pattern card for %p and points to its title box",
    (q) => {
      const [first] = searchSite(q, {});
      expect(first).toMatchObject({
        place: "Learning · Patterns",
        title: "Three-tier architecture",
        href: "/admin/pages/learning?find=list-patterns-0-title",
      });
    },
  );

  it("finds the edited text, not the text it replaced", () => {
    const edits = { "contact.title": "Zebra heading" };
    expect(searchSite("zebra", edits)[0].href).toBe(
      "/admin/pages/contact?find=f-contact.title",
    );
    const items = [{ ...toFlat(def("patterns"), patterns[0]), title: "Yak" }];
    const saved = { [listKey("patterns")]: JSON.stringify(items) };
    expect(searchSite("yak", saved)[0].title).toBe("Yak");
    expect(
      searchSite("OIDC federation", saved).map((f) => f.place),
    ).not.toContain("Learning · Patterns");
  });

  it("finds a section's switch, and projects and posts", () => {
    expect(
      searchSite("youtube", {}).some((f) => f.href.includes("find=section-")),
    ).toBe(true);
    const post = {
      place: "Blog",
      title: "A post",
      texts: ["", `${"word ".repeat(60)}quokka ${"word ".repeat(60)}`],
      href: "/admin/blog/edit/1",
    };
    const [hit] = searchSite("quokka", {}, [post]);
    expect(hit.href).toBe(post.href);
    expect(hit.text).toContain("quokka");
    expect(hit.text.length).toBeLessThan(125);
  });

  it("gives nothing for a very short search, or words that are not there", () => {
    expect(searchSite("a".repeat(MIN_QUERY - 1), {})).toEqual([]);
    expect(searchSite("xylophone quartz", {})).toEqual([]);
  });

  it("points only to boxes that exist", () => {
    for (const q of ["the", "a ", "kubernetes", "terraform", "medical"])
      for (const { href } of searchSite(q, {})) {
        const url = new URL(href, "http://x");
        const page = pageById(url.pathname.split("/").pop()!)!;
        const id = url.searchParams.get("find")!;
        if (id.startsWith("section-")) continue;
        const list = LISTS.find((l) => id.startsWith(`list-${l.id}-`));
        if (list) {
          expect(list.page).toBe(page.id);
          const rest = id.slice(`list-${list.id}-`.length);
          expect(parseInt(rest, 10)).toBeLessThan(list.defaults.length);
          expect(list.fields.map((f) => f.key)).toContain(
            rest.replace(/^\d+-/, ""),
          );
        } else
          expect(
            page.groups.flatMap((g) => g.fields.map((f) => `f-${f.path}`)),
          ).toContain(id);
      }
  });
});

describe("texts that became cards", () => {
  const edits = {
    "patterns.0.title": "My title",
    "terraformJourney.steps.1.body": "My step",
    "clinical.rows.0.to": "My habit",
  };
  it("keeps the edits made one box at a time, on the page and in the admin", () => {
    expect(withEdits("patterns", patterns, edits)[0].title).toBe("My title");
    expect(
      withEdits("terraformJourney", terraformJourney, edits).steps[1].body,
    ).toBe("My step");
    const p = listForAdmin(def("patterns"), edits);
    expect(p.items[0].title).toBe("My title");
    expect(p.edited).toBe(true);
    expect(listForAdmin(def("terraformSteps"), edits).items[1].body).toBe(
      "My step",
    );
    expect(listForAdmin(def("clinicalRows"), edits).items[0].to).toBe(
      "My habit",
    );
    expect(listForAdmin(def("terraformSteps"), {}).edited).toBe(false);
  });
  it("still names those edits in the history", () => {
    expect(
      describeChange({ key: "patterns.0.title", before: null, after: "X" }),
    ).toEqual({
      label: "Patterns: Pattern 1 · Title",
      before: ["Three-tier architecture"],
      after: ["X"],
    });
    expect(replacedBy("patterns.0.title")).toBe("list.patterns");
    expect(replacedBy("terraformJourney.steps.1.body")).toBe(
      "list.terraformSteps",
    );
    expect(replacedBy("terraformJourney.title")).toBeUndefined();
    expect(EARLIER.every((g) => g.fields.length > 0)).toBe(true);
  });
  it("shows such an edit as what the list's first save replaced", () => {
    const after = listForAdmin(def("patterns"), edits).items.map((i, n) =>
      n === 0 ? { ...i, title: "New" } : i,
    );
    expect(
      describeChange(
        {
          key: listKey("patterns"),
          before: null,
          after: JSON.stringify(after),
        },
        edits,
      ),
    ).toEqual({ label: "Patterns", before: ["My title"], after: ["New"] });
  });
  it("accepts a new pattern with no drawing and a step with no link", () => {
    const pattern = { title: "A", body: "B", usedIn: "C", visual: "none" };
    expect(checkList(def("patterns"), [pattern])).toHaveProperty("items");
    const step = { title: "A", when: "B", body: "C", concept: "D" };
    expect(checkList(def("terraformSteps"), [step])).toHaveProperty("items");
  });
});

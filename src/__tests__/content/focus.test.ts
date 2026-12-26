import {
  FOCUS_KEY,
  MARKS_KEY,
  defaultMark,
  fits,
  focusCopy,
  focusOf,
  isInFocus,
  marksOf,
} from "@/content/focus";
import { listKey, withEdits } from "@/content/lists";
import {
  SECTIONS,
  forFocus,
  isDefaultLayout,
  isShown,
  resolveSections,
} from "@/content/sections";
import {
  certifications,
  contact,
  dataProjectCards,
  dataProjects,
  hero,
  projectCards,
  projectSlug,
  projects,
  timeline,
} from "@/content/portfolio";

const cloud = { [FOCUS_KEY]: "cloud" };
const data = { [FOCUS_KEY]: "data" };

describe("the focus", () => {
  it("is both sides unless a known one is saved", () => {
    expect(focusOf({})).toBe("both");
    expect(focusOf({ [FOCUS_KEY]: "<script>" })).toBe("both");
    expect(focusOf(data)).toBe("data");
  });
  it("shows what belongs to both, and only one of the sides", () => {
    expect(fits("both", "data")).toBe(true);
    expect(fits("cloud", "data")).toBe(false);
    expect(fits("cloud", "both")).toBe(true);
  });
});

describe("sections", () => {
  const shown = (focus: "both" | "cloud" | "data") =>
    forFocus("home", resolveSections("home"), focus)
      .filter((s) => s.visible)
      .map((s) => s.id);
  it("leave out the other side and the choice between them", () => {
    expect(shown("both")).toContain("tracks");
    expect(shown("cloud")).toEqual([
      "hero",
      "platform",
      "work",
      "timeline",
      "contact",
    ]);
    expect(shown("data")).toEqual(["hero", "work", "timeline", "contact"]);
  });
  it("follow the version chosen in the admin, which counts as a change", () => {
    const layout = resolveSections("home", [
      { id: "platform", visible: true, audience: "both" },
    ]);
    expect(isShown(forFocus("home", layout, "data"), "platform")).toBe(true);
    expect(isDefaultLayout("home", layout)).toBe(false);
  });
  it("do not keep a version that is the default anyway, or an unknown one", () => {
    for (const audience of ["cloud", "nonsense"]) {
      const first = resolveSections("home", [
        { id: "platform", visible: true, audience },
      ])[1];
      expect(first).toEqual({ id: "platform", visible: true });
    }
  });
  it("of other pages can be switched on for Home, and start off", () => {
    for (const id of ["record", "labs", "layers", "decisions"]) {
      const def = SECTIONS.home.find((d) => d.id === id);
      expect(def?.hiddenByDefault).toBe(true);
      expect(
        isShown(resolveSections("home", [{ id, visible: true }]), id),
      ).toBe(true);
    }
  });
});

describe("lists and wording", () => {
  const tags = (o: Record<string, string>) =>
    new Set(withEdits("timeline", timeline, o).entries.map((e) => e.tag));
  it("keep medicine and study in both versions of the timeline", () => {
    expect(tags(cloud)).toEqual(new Set(["Medicine", "Study", "Cloud"]));
    expect(tags(data)).toEqual(new Set(["Medicine", "Study", "Data"]));
  });
  it("show each side its own certifications and project cards", () => {
    const names = withEdits("certifications", certifications, data);
    expect(names.map((c) => c.name)).toEqual([
      "Google Data Analytics Professional",
    ]);
    expect(withEdits("projectCards", projectCards, data)).toEqual([]);
    expect(withEdits("dataProjectCards", dataProjectCards, data)).toHaveLength(
      dataProjects.length,
    );
  });
  it("let an item be marked for the other version", () => {
    const item = {
      title: "Shared",
      status: "Live",
      body: "x",
      stack: "Go",
      audience: "both",
    };
    const saved = { [listKey("cloudCards")]: JSON.stringify([item]) };
    expect(
      withEdits("projectCards", projectCards, { ...saved, ...data }),
    ).toHaveLength(1);
  });
  it("use that version's wording, and its admin edits", () => {
    expect(withEdits("contact", contact, data).body).toBe(
      focusCopy.data.contact,
    );
    expect(withEdits("contact", contact, {}).body).toBe(contact.body);
    expect(
      withEdits("hero", hero, {
        ...data,
        "focusCopy.data.headlineEmphasis": "dashboards",
      }).headlineEmphasis,
    ).toBe("dashboards");
  });
  it("keep each intro to 20 words or fewer, like the main one", () => {
    for (const { intro } of Object.values(focusCopy))
      expect(intro.split(/\s+/).length).toBeLessThanOrEqual(20);
  });
  it("say nothing about the other side in the data version", () => {
    expect(JSON.stringify(focusCopy.data)).not.toMatch(
      /devops|kubernetes|cloud|terraform|platform/i,
    );
  });
});

describe("projects, posts and CVs", () => {
  it("start on the side they are known to be on", () => {
    expect(defaultMark("project", projectSlug(projects[0].title), "")).toBe(
      "cloud",
    );
    expect(defaultMark("post", "a-deploy-that-failed-safely", "")).toBe(
      "cloud",
    );
    expect(defaultMark("post", "something-new", "")).toBe("both");
  });
  it.each([
    ["DevOps CV", "cloud"],
    ["Data and analytics CV", "data"],
    ["Data platform engineer CV", "both"],
    ["General CV", "both"],
  ])("puts %s in %s", (name, side) => {
    expect(defaultMark("cv", "1", name)).toBe(side);
  });
  it("follow the admin's mark", () => {
    const marks = { [MARKS_KEY]: '{"post:something-new":"cloud"}' };
    expect(isInFocus({ ...marks, ...data }, "post", "something-new")).toBe(
      false,
    );
    expect(isInFocus(marks, "post", "something-new")).toBe(true);
  });
  it("ignore a damaged row", () => {
    expect(marksOf({ [MARKS_KEY]: "[" })).toEqual({});
    expect(marksOf({ [MARKS_KEY]: '{"a":"x","b":"data"}' })).toEqual({
      b: "data",
    });
  });
});

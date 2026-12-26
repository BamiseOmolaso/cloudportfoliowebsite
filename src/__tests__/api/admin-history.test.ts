/** @jest-environment node */
/** Saving, looking back and restoring, against a small database kept in memory. */
import { NextRequest } from "next/server";

type Row = { key: string; value: string };
type Save = { id: string; page: string; changes: unknown; createdAt: Date };
const content = new Map<string, string>();
let saves: Save[] = [];
let tick = 0;
let failNext = false;

jest.mock("@/lib/db", () => ({
  db: {
    siteContent: {
      findMany: async (q?: { where?: { key?: { in: string[] } } }) =>
        Array.from(content, ([key, value]) => ({ key, value })).filter(
          (r) => !q?.where?.key || q.where.key.in.includes(r.key),
        ),
      upsert:
        ({ create }: { create: Row }) =>
        () =>
          content.set(create.key, create.value),
      deleteMany:
        ({ where }: { where: { key: string } }) =>
        () =>
          content.delete(where.key),
    },
    siteContentHistory: {
      findMany: async (q: {
        where?: { page?: string };
        skip?: number;
        take?: number;
      }) =>
        [...saves]
          .reverse()
          .filter((s) => !q.where?.page || s.page === q.where.page)
          .slice(q.skip ?? 0, (q.skip ?? 0) + (q.take ?? 9999)),
      findUnique: async ({ where }: { where: { id: string } }) =>
        saves.find((s) => s.id === where.id) ?? null,
      create:
        ({ data }: { data: Omit<Save, "createdAt"> }) =>
        () =>
          saves.push({ ...data, createdAt: new Date(++tick * 1000) }),
      deleteMany:
        ({ where }: { where: { id: { in: string[] } } }) =>
        () => {
          saves = saves.filter((s) => !where.id.in.includes(s.id));
        },
    },
    $transaction: async (ops: (() => void)[]) => {
      if (failNext) throw new Error("database down");
      ops.forEach((op) => op());
    },
  },
}));
jest.mock("@/lib/api-security", () => ({
  secureAdminRoute: jest.fn((handler: unknown) => handler),
  handleError: () => new Response(null, { status: 500 }),
}));

import { GET, POST } from "@/app/api/admin/history/route";
import { KEEP_SAVES, saveEdits } from "@/lib/content-history";
import { secureAdminRoute } from "@/lib/api-security";
import { LISTS, listForAdmin } from "@/content/lists";

const guarded = (secureAdminRoute as jest.Mock).mock.calls.length;
const list = async (query = "") =>
  (await GET(new NextRequest(`http://x/api/admin/history${query}`))).json();
const restore = (id: string) =>
  POST(
    new NextRequest("http://x/api/admin/history", {
      method: "POST",
      body: JSON.stringify({ id }),
    }),
  );
const INTRO = "homeHero.intro";

beforeEach(() => {
  content.clear();
  saves = [];
  failNext = false;
});

describe("history", () => {
  it("is behind the admin check, for reading and restoring", () => {
    expect(guarded).toBe(2);
  });

  it("shows the text before and after each save, newest first", async () => {
    await saveEdits("home", [{ key: INTRO, value: "One" }]);
    await saveEdits("home", [{ key: INTRO, value: "Two" }]);
    const [second, first] = await list();
    expect(second).toMatchObject({ page: "Home", undone: false });
    expect(second.changes[0]).toMatchObject({
      before: ["One"],
      after: ["Two"],
    });
    expect(first.changes[0].before[0]).toMatch(/medical doctor/i);
    expect(first.changedSince).toBe(true);
    expect(second.changedSince).toBe(false);
  });

  it("puts back what a save replaced, and that can be undone too", async () => {
    await saveEdits("home", [{ key: INTRO, value: "One" }]);
    await saveEdits("home", [{ key: INTRO, value: "Two" }]);
    expect((await restore(saves[1].id)).status).toBe(200);
    expect(content.get(INTRO)).toBe("One");
    expect(saves).toHaveLength(3);
    expect((await list())[1].undone).toBe(true);
    await restore(saves[2].id);
    expect(content.get(INTRO)).toBe("Two");
  });

  it("goes back to the original text by removing the edit", async () => {
    await saveEdits("home", [{ key: INTRO, value: "One" }]);
    await restore(saves[0].id);
    expect(content.has(INTRO)).toBe(false);
  });

  it("records nothing when nothing changed", async () => {
    await saveEdits("home", [{ key: INTRO, value: null }]);
    expect(saves).toHaveLength(0);
  });

  it("saves the edit and its history together or not at all", async () => {
    failNext = true;
    await expect(
      saveEdits("home", [{ key: INTRO, value: "One" }]),
    ).rejects.toThrow();
    expect(content.size + saves.length).toBe(0);
  });

  it("keeps only the newest saves", async () => {
    for (let i = 0; i < KEEP_SAVES + 5; i++)
      await saveEdits("home", [{ key: INTRO, value: `Text ${i}` }]);
    expect(saves).toHaveLength(KEEP_SAVES);
    expect(content.get(INTRO)).toBe(`Text ${KEEP_SAVES + 4}`);
  });

  it("shows one page's saves", async () => {
    await saveEdits("home", [{ key: INTRO, value: "One" }]);
    await saveEdits("site", [{ key: "site.focus", value: "data" }]);
    const [only, ...rest] = await list("?page=site");
    expect(rest).toHaveLength(0);
    expect(only.page).toBe("Site focus");
    expect(only.changes[0]).toEqual({
      label: "What everyone sees",
      before: ["Both"],
      after: ["Data only"],
    });
  });

  it("names what changed in a list and in the sections", async () => {
    const def = LISTS.find((l) => l.id === "certifications");
    if (!def) throw new Error("no certifications list");
    const items = listForAdmin(def, {}).items;
    const [first, second, ...others] = items;
    await saveEdits("about", [
      {
        key: "list.certifications",
        value: JSON.stringify([{ ...first, year: "2030" }, ...others]),
      },
      {
        key: "layout.about",
        value: JSON.stringify([
          { id: "record", visible: true },
          { id: "clinical", visible: false },
        ]),
      },
    ]);
    const [{ changes }] = await list();
    expect(changes[0].before).toEqual([
      `${first.name}, year: ${first.year}`,
      second.name,
    ]);
    expect(changes[0].after).toEqual([`${first.name}, year: 2030`]);
    expect(changes[1].before).toEqual(["Why a doctor: on, DevOps version"]);
    expect(changes[1].after).toEqual(["Why a doctor: off, DevOps version"]);
  });

  it("changes nothing when the save is unknown or no longer fits the site", async () => {
    expect((await restore("nope")).status).toBe(404);
    saves.push({
      id: "old",
      page: "home",
      changes: [{ key: "gone.text", before: "x", after: "y" }],
      createdAt: new Date(),
    });
    expect((await restore("old")).status).toBe(409);
    saves[0].changes = [
      { key: "list.certifications", before: '[{"name":""}]', after: null },
    ];
    expect((await restore("old")).status).toBe(409);
    expect(content.size).toBe(0);
  });
});

describe("an edit to one text of a list that has since been saved as a whole", () => {
  it("can't be put back, because it would change nothing", async () => {
    content.clear();
    saves = [];
    await saveEdits("learning", [{ key: "patterns.0.title", value: "One" }]);
    const [{ id }] = await list();
    content.set("list.patterns", "[]");
    expect((await restore(id)).status).toBe(409);
    expect(content.get("patterns.0.title")).toBe("One");
    content.delete("list.patterns");
    expect((await restore(id)).status).toBe(200);
    expect(content.has("patterns.0.title")).toBe(false);
  });
});

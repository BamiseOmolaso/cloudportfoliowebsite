/** @jest-environment node */
import { NextRequest } from "next/server";

const siteContent = {
  findMany: jest.fn(),
  upsert: jest.fn((a) => ({ upsert: a })),
  deleteMany: jest.fn((a) => ({ delete: a })),
};
const $transaction = jest.fn();
jest.mock("@/lib/db", () => ({
  db: {
    siteContent: {
      findMany: (...a: unknown[]) => siteContent.findMany(...a),
      upsert: (a: unknown) => siteContent.upsert(a),
      deleteMany: (a: unknown) => siteContent.deleteMany(a),
    },
    siteContentHistory: { findMany: async () => [], create: jest.fn() },
    project: {
      findMany: async () => [
        { slug: "infergate", title: "infergate" },
        { slug: "other", title: "Other" },
      ],
    },
    blogPost: { findMany: async () => [] },
    cv: { findMany: async () => [{ id: "c1", name: "Data CV" }] },
    $transaction: (...a: unknown[]) => $transaction(...a),
  },
}));
jest.mock("@/lib/api-security", () => ({
  secureAdminRoute: jest.fn((handler: unknown) => handler),
  handleError: () => new Response(null, { status: 500 }),
}));

import { GET, PUT } from "@/app/api/admin/focus/route";
import { secureAdminRoute } from "@/lib/api-security";
import { GET as openLink } from "@/app/for/[view]/route";

const put = (body: unknown) =>
  PUT(
    new NextRequest("http://localhost/api/admin/focus", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  );
const open = (view: string) =>
  openLink(new Request("http://localhost/"), {
    params: Promise.resolve({ view }),
  });

// Counted before the calls are cleared: one for each handler, when the route was loaded.
const guarded = (secureAdminRoute as jest.Mock).mock.calls.length;
beforeEach(() => {
  jest.clearAllMocks();
  siteContent.findMany.mockResolvedValue([]);
});

describe("admin focus API", () => {
  it("is behind the admin check, for reading and saving", () => {
    expect(guarded).toBe(2);
  });
  it("lists what can be marked with its default side", async () => {
    const data = await (await GET(new NextRequest("http://localhost/"))).json();
    expect(data.focus).toBe("both");
    expect(
      data.items.map((i: { key: string; audience: string }) => [
        i.key,
        i.audience,
      ]),
    ).toEqual([
      ["project:infergate", "cloud"],
      ["project:other", "both"],
      ["cv:c1", "data"],
    ]);
  });
  it("saves one side, and removes the row for both", async () => {
    await put({ focus: "data" });
    expect(siteContent.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { key: "site.focus", value: "data" },
      }),
    );
    siteContent.findMany.mockResolvedValue([
      { key: "site.focus", value: "data" },
    ]);
    await put({ focus: "both" });
    expect(siteContent.deleteMany).toHaveBeenCalledWith({
      where: { key: "site.focus" },
    });
  });
  it("keeps only marks that exist and differ from the default", async () => {
    await put({
      marks: {
        "project:other": "data",
        "project:infergate": "cloud",
        "project:gone": "data",
      },
    });
    expect(siteContent.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { key: "site.marks", value: '{"project:other":"data"}' },
      }),
    );
  });
  it("refuses anything else", async () => {
    expect((await put({ focus: "sales" })).status).toBe(400);
    expect($transaction).not.toHaveBeenCalled();
  });
});

describe("/for/<view>", () => {
  it.each([
    ["devops", "site_view=cloud;"],
    ["data", "site_view=data;"],
  ])("%s sets the version for this browser session", async (view, cookie) => {
    const res = await open(view);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/");
    expect(res.headers.get("set-cookie")).toContain(cookie);
    expect(res.headers.get("set-cookie")).not.toContain("Max-Age");
    expect(res.headers.get("set-cookie")).toContain("HttpOnly");
  });
  it("all goes back to the normal site", async () => {
    expect((await open("all")).headers.get("set-cookie")).toContain(
      "Max-Age=0",
    );
  });
  it.each(["other", "constructor", "__proto__"])(
    "%s is not found",
    async (v) => {
      expect((await open(v)).status).toBe(404);
    },
  );
});

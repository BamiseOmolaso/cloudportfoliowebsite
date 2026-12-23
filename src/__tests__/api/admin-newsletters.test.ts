/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const nlFind = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const nlList = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const nlUpdate = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const sendCount = jest.fn<(...a: unknown[]) => Promise<number>>();

jest.mock("@/lib/db", () => ({
  db: {
    newsletter: { findUnique: nlFind, findMany: nlList, update: nlUpdate },
    newsletterSend: { count: sendCount },
  },
}));
jest.mock("@/lib/resend", () => ({ resend: () => ({}) }));
jest.mock("@/lib/sanitize-server", () => ({
  sanitizeHtmlServer: (html: string) => html,
}));
jest.mock("@/lib/api-security", () => ({
  secureAdminRoute: (handler: (...a: unknown[]) => unknown) => (req: unknown) =>
    handler(req, { id: "1", email: "me@example.com", role: "admin" }),
  sanitizeContent: (html: string) => html,
  mapPrismaError: () => ({ message: "db", status: 500 }),
  handleError: (_e: unknown, message: string) =>
    new Response(JSON.stringify({ error: message }), { status: 500 }),
}));

let ONE: typeof import("@/app/api/admin/newsletters/[id]/route");
let LIST: (typeof import("@/app/api/admin/newsletters/route"))["GET"];
beforeAll(async () => {
  ONE = await import("@/app/api/admin/newsletters/[id]/route");
  ({ GET: LIST } = await import("@/app/api/admin/newsletters/route"));
});

const row = (status: string, minutesQuiet: number) => ({
  id: "n1",
  subject: "S",
  content: "<p>x</p>",
  status,
  scheduledFor: null,
  sentAt: null,
  createdAt: new Date("2026-12-01"),
  updatedAt: new Date(Date.now() - minutesQuiet * 60_000),
  newsletterSends: [],
});
const params = { params: Promise.resolve({ id: "n1" }) };
const put = () =>
  ONE.PUT(
    new Request("http://x", {
      method: "PUT",
      body: JSON.stringify({ subject: "New" }),
    }) as never,
    params,
  );

beforeEach(() => {
  jest.clearAllMocks();
  nlUpdate.mockResolvedValue(row("draft", 0));
  sendCount.mockResolvedValue(0);
});

describe("stalled sends in the admin newsletter API", () => {
  it.each([
    [1, false],
    [10, true],
  ])("GET says whether a send quiet for %i minutes stalled", async (m, is) => {
    nlFind.mockResolvedValue(row("sending", m));
    const one = await ONE.GET(new Request("http://x") as never, params);
    expect((await one.json()).stalled).toBe(is);

    nlList.mockResolvedValue([row("sending", m)]);
    const list = await LIST(new Request("http://x") as never);
    expect((await list.json())[0].stalled).toBe(is);
  });

  it("refuses to edit while a send is live", async () => {
    nlFind.mockResolvedValue(row("sending", 1));
    expect((await put()).status).toBe(409);
    expect(nlUpdate).not.toHaveBeenCalled();
  });

  it("settles a stalled send before saving the edit", async () => {
    nlFind.mockResolvedValue(row("sending", 10));
    expect((await put()).status).toBe(200);
    expect(nlUpdate).toHaveBeenNthCalledWith(1, {
      where: { id: "n1" },
      data: { status: "draft" },
    });
    expect(nlUpdate).toHaveBeenCalledTimes(2);
  });
});

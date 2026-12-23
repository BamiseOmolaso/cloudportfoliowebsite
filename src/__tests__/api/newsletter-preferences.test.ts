/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const findFirst = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const update = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const audit = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const transaction = jest.fn<(work: Promise<unknown>[]) => Promise<unknown>>();
jest.mock("@/lib/db", () => ({
  db: {
    newsletterSubscriber: { findFirst, update },
    newsletterAuditLog: { create: audit },
    $transaction: (work: Promise<unknown>[]) => transaction(work),
  },
}));
const limited: string[] = [];
jest.mock("@/lib/rate-limit", () => ({
  apiLimiter: {},
  withRateLimit: (_l: unknown, key: string, handler: unknown) => {
    limited.push(key);
    return handler;
  },
}));

let PUT: (r: Request) => Promise<Response>;
beforeAll(async () => {
  const route = await import("@/app/api/newsletter/preferences/route");
  PUT = route.PUT as unknown as typeof PUT;
});
beforeEach(() => {
  jest.clearAllMocks();
  findFirst.mockResolvedValue({ id: "s1" });
  update.mockResolvedValue({});
  audit.mockResolvedValue({});
  transaction.mockImplementation((work) => Promise.all(work));
});

const call = (body: unknown) =>
  PUT(
    new Request("http://x", {
      method: "PUT",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
const preferences = { frequency: "monthly", categories: ["Design"] };
const saved = () =>
  (update.mock.calls[0][0] as { data: Record<string, unknown> }).data;

describe("PUT /api/newsletter/preferences", () => {
  it("is rate limited", () => {
    expect(limited).toEqual([
      "newsletter-preferences-read",
      "newsletter-preferences",
    ]);
  });

  it("saves what the page sends, with its audit row, in one transaction", async () => {
    const res = await call({ token: "t", name: "  Ada ", preferences });
    expect(res.status).toBe(200);
    expect(saved()).toMatchObject({ name: "Ada", preferences });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(audit).toHaveBeenCalledTimes(1);
  });

  it.each([[""], [null]])("clears the name when it is %j", async (name) => {
    expect((await call({ token: "t", name })).status).toBe(200);
    expect(saved().name).toBeNull();
    expect(saved()).not.toHaveProperty("preferences");
  });

  it("leaves the name alone when none is sent", async () => {
    await call({ token: "t", preferences });
    expect(saved()).not.toHaveProperty("name");
  });

  it.each([
    ["bad JSON", "not json"],
    ["no token", { name: "Ada" }],
    ["a token that is not text", { token: 42 }],
    ["angle brackets in the name", { token: "t", name: "<b>Ada" }],
    ["a long name", { token: "t", name: "a".repeat(101) }],
    ["preferences as text", { token: "t", preferences: "all" }],
    [
      "an unknown frequency",
      { token: "t", preferences: { ...preferences, frequency: "hourly" } },
    ],
    [
      "too many categories",
      {
        token: "t",
        preferences: { ...preferences, categories: Array(21).fill("a") },
      },
    ],
    [
      "a long category",
      {
        token: "t",
        preferences: { ...preferences, categories: ["a".repeat(51)] },
      },
    ],
  ])("refuses %s", async (_label, body) => {
    const res = await call(body);
    expect(res.status).toBe(400);
    expect(typeof (await res.json()).error).toBe("string");
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("reports failure if the transaction fails", async () => {
    transaction.mockRejectedValue(new Error("database down"));
    expect((await call({ token: "t", preferences })).status).toBe(500);
  });
});

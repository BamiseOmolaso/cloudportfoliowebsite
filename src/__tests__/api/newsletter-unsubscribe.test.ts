/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const findFirst = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const update = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const audit = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const transaction = jest.fn();
jest.mock("@/lib/db", () => {
  const db = {
    newsletterSubscriber: { findFirst, updateMany: update },
    newsletterAuditLog: { create: audit },
    $transaction: (work: (tx: unknown) => unknown) => {
      transaction();
      return work(db);
    },
  };
  return { db };
});
const limited: string[] = [];
jest.mock("@/lib/rate-limit", () => ({
  apiLimiter: {},
  withRateLimit: (_l: unknown, key: string, handler: unknown) => {
    limited.push(key);
    return handler;
  },
}));

type Handler = (r: Request) => Promise<Response>;
let POST: Handler;
let oneClickPost: Handler;
let oneClickGet: Handler;
beforeAll(async () => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://example.com";
  const page = await import("@/app/api/newsletter/unsubscribe/route");
  const oneClick =
    await import("@/app/api/newsletter/unsubscribe/one-click/route");
  POST = page.POST as unknown as Handler;
  oneClickPost = oneClick.POST;
  oneClickGet = oneClick.GET;
});
beforeEach(() => {
  jest.clearAllMocks();
  findFirst.mockResolvedValue({ id: "s1", isSubscribed: true });
  update.mockResolvedValue({ count: 1 });
  audit.mockResolvedValue({});
});

const call = (body: unknown) =>
  POST(
    new Request("http://x", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
const saved = () =>
  (update.mock.calls[0][0] as { data: Record<string, unknown> }).data;

describe("POST /api/newsletter/unsubscribe", () => {
  it("is rate limited", () => {
    expect(limited).toEqual([
      "newsletter-unsubscribe-read",
      "newsletter-unsubscribe",
    ]);
  });

  it("unsubscribes and records when it happened and why, in one transaction", async () => {
    const res = await call({
      token: "t",
      reason: "too_many_emails",
      feedback: "weekly is a lot",
    });
    expect(res.status).toBe(200);
    expect(saved()).toMatchObject({
      isSubscribed: false,
      unsubscribeReason: "too_many_emails",
      unsubscribeFeedback: "weekly is a lot",
    });
    expect(saved().unsubscribedAt).toBeInstanceOf(Date);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(audit).toHaveBeenCalledWith({
      data: expect.objectContaining({
        subscriberId: "s1",
        action: "unsubscribed",
      }),
    });
  });

  it("cuts a long reason and long feedback instead of refusing", async () => {
    const res = await call({
      token: "t",
      reason: `  ${"r".repeat(80)}  `,
      feedback: "f".repeat(3000),
    });
    expect(res.status).toBe(200);
    expect(saved().unsubscribeReason).toBe("r".repeat(50));
    expect(saved().unsubscribeFeedback).toBe("f".repeat(2000));
  });

  it("ignores answers that are not text", async () => {
    const res = await call({ token: "t", reason: 42, feedback: { a: 1 } });
    expect(res.status).toBe(200);
    expect(saved()).toMatchObject({
      unsubscribeReason: null,
      unsubscribeFeedback: null,
    });
  });

  it("changes nothing the second time, keeping the first date and reason", async () => {
    findFirst.mockResolvedValue({ id: "s1", isSubscribed: false });
    expect((await call({ token: "t", reason: "new" })).status).toBe(200);
    expect(update).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  it("writes one audit row when two requests arrive at once", async () => {
    update.mockResolvedValue({ count: 0 });
    expect((await call({ token: "t" })).status).toBe(200);
    expect(audit).not.toHaveBeenCalled();
  });

  it("reports failure if the transaction fails", async () => {
    audit.mockRejectedValue(new Error("database down"));
    expect((await call({ token: "t" })).status).toBe(500);
  });

  it("rejects a missing, malformed or unknown token", async () => {
    for (const body of [{}, { token: 42 }, "not json", "null"]) {
      expect((await call(body)).status).toBe(400);
    }
    expect(findFirst).not.toHaveBeenCalled();
    findFirst.mockResolvedValue(null);
    expect((await call({ token: "nope" })).status).toBe(404);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("/api/newsletter/unsubscribe/one-click", () => {
  const url = "http://internal/api/newsletter/unsubscribe/one-click";
  const post = (query: string) =>
    oneClickPost(
      new Request(`${url}${query}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "List-Unsubscribe=One-Click",
      }),
    );

  it("unsubscribes on the mail app's POST and says so in the audit row", async () => {
    expect((await post("?token=t")).status).toBe(200);
    expect(saved()).toMatchObject({ isSubscribed: false });
    expect(audit).toHaveBeenCalledWith({
      data: expect.objectContaining({
        details: expect.objectContaining({ method: "one-click" }),
      }),
    });
  });

  it("answers 404 for an unknown or missing token", async () => {
    expect((await post("")).status).toBe(404);
    expect(findFirst).not.toHaveBeenCalled();
    findFirst.mockResolvedValue(null);
    expect((await post("?token=nope")).status).toBe(404);
    expect(update).not.toHaveBeenCalled();
  });

  it("sends someone who opens the address to the page, changing nothing", async () => {
    const res = await oneClickGet(new Request(`${url}?token=a%26b`));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(
      "https://example.com/unsubscribe?token=a%26b",
    );
    expect(findFirst).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});

/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

// What the email sender returns (mirrors the Sender type in src/lib/newsletter-send.ts).
type SendResult = { id?: string | null; error: { message: string } | null };

const nlFind = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const nlUpdate = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const sendUpsert = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const sendCount = jest.fn<(...a: unknown[]) => Promise<number>>();
const subUpdate = jest.fn<(...a: unknown[]) => Promise<unknown>>();
const nlUpdateMany = jest.fn<(...a: unknown[]) => Promise<{ count: number }>>();
const resendSend = jest.fn<(...a: unknown[]) => Promise<unknown>>();

jest.mock("@/lib/db", () => ({
  db: {
    newsletter: {
      findUnique: nlFind,
      update: nlUpdate,
      updateMany: nlUpdateMany,
    },
    newsletterSend: { upsert: sendUpsert, count: sendCount },
    newsletterSubscriber: { update: subUpdate },
  },
}));
// The real sanitiser needs a browser-like DOM, which is tested on its own (sanitize-server.test.ts).
const sanitize = jest.fn((html: string) =>
  html.replace(/<script[\s\S]*?<\/script>/g, ""),
);
jest.mock("@/lib/sanitize-server", () => ({
  sanitizeHtmlServer: (html: string) => sanitize(html),
}));
jest.mock("@/lib/resend", () => ({
  resend: () => ({
    emails: { send: (...a: unknown[]) => resendSend(...a) },
  }),
}));

type Mod = typeof import("@/lib/newsletter-send");
let absolutizeImages: Mod["absolutizeImages"];
let buildEmail: Mod["buildEmail"];
let isSending: Mod["isSending"];
let runSend: Mod["runSend"];
let sendTest: Mod["sendTest"];
let firstNameOf: Mod["firstNameOf"];
let claimSend: Mod["claimSend"];
let settleSend: Mod["settleSend"];
let isStalled: Mod["isStalled"];
let STALE_AFTER_MS: Mod["STALE_AFTER_MS"];
let SEND_TIMEOUT_MS: Mod["SEND_TIMEOUT_MS"];

beforeAll(async () => {
  ({
    absolutizeImages,
    buildEmail,
    firstNameOf,
    isSending,
    runSend,
    sendTest,
    claimSend,
    settleSend,
    isStalled,
    STALE_AFTER_MS,
    SEND_TIMEOUT_MS,
  } = await import("@/lib/newsletter-send"));
});

const BASE = "https://site.example";
const newsletter = {
  id: "n1",
  subject: "October",
  content:
    '<p>Hi {name}</p><img src="/uploads/a.png"><script>alert(1)</script>',
};
const person = (
  id: string,
  name: string | null = "Ada",
  token: string | null = "tok",
) => ({
  id,
  email: `${id}@example.com`,
  name,
  unsubscribeToken: token,
});

beforeEach(() => {
  jest.clearAllMocks();
  process.env.NEXT_PUBLIC_SITE_URL = BASE;
  nlFind.mockResolvedValue(newsletter);
  nlUpdate.mockResolvedValue({});
  sendUpsert.mockResolvedValue({});
  subUpdate.mockResolvedValue({});
  sendCount.mockResolvedValue(1);
  nlUpdateMany.mockResolvedValue({ count: 1 });
  resendSend.mockResolvedValue({ data: { id: "re_1" }, error: null });
});

describe("buildEmail", () => {
  it("greets by name, escapes it, adds an unsubscribe link and sanitises the message", () => {
    const { html, text } = buildEmail(
      newsletter.content,
      { name: '<b>"Ada"</b>' },
      `${BASE}/unsubscribe?token=t`,
      BASE,
    );
    expect(html).toContain("Hi &lt;b&gt;&quot;Ada&quot;&lt;/b&gt;");
    expect(html).toContain(`${BASE}/unsubscribe?token=t`);
    expect(sanitize).toHaveBeenCalledWith(newsletter.content);
    expect(html).not.toContain("<script");
    expect(text).toContain(
      "Unsubscribe: https://site.example/unsubscribe?token=t",
    );
  });

  it("falls back to 'there' when there is no name", () => {
    expect(
      buildEmail("<p>Hi {name}</p>", { name: null }, "u", BASE).html,
    ).toContain("Hi there");
  });

  it("makes picture addresses absolute, leaving full ones alone", () => {
    expect(absolutizeImages('<img src="/uploads/a.png">', BASE)).toBe(
      '<img src="https://site.example/uploads/a.png">',
    );
    expect(absolutizeImages('<img src="https://m.example/a.png">', BASE)).toBe(
      '<img src="https://m.example/a.png">',
    );
  });
});

describe("firstNameOf", () => {
  it("uses the first word of a name", () => {
    expect(firstNameOf("Ada")).toBe("Ada");
    expect(firstNameOf("  Ada Obi  ")).toBe("Ada");
    expect(firstNameOf("Mary-Jane Watson")).toBe("Mary-Jane");
  });

  it("falls back to 'there' when there is no name", () => {
    expect(firstNameOf(null)).toBe("there");
    expect(firstNameOf(undefined)).toBe("there");
    expect(firstNameOf("   ")).toBe("there");
  });

  it("greets a full name by first name in the email", () => {
    const { html } = buildEmail(
      "<p>Hi {name}</p>",
      { name: "Ada Obi" },
      "u",
      BASE,
    );
    expect(html).toContain("Hi Ada");
    expect(html).not.toContain("Obi");
  });
});

describe("runSend", () => {
  it("emails each person, records each send, and marks the newsletter sent", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ id: "re_1", error: null });
    const result = await runSend("n1", [person("a"), person("b")], {
      send,
      delayMs: 0,
    });
    expect(result).toEqual({ sent: 2, failed: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0]).toMatchObject({
      to: "a@example.com",
      subject: "October",
      headers: {
        "List-Unsubscribe": `<${BASE}/api/newsletter/unsubscribe/one-click?token=tok>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    // The link a person clicks in the message is still the page.
    expect((send.mock.calls[0][0] as { html: string }).html).toContain(
      `href="${BASE}/unsubscribe?token=tok"`,
    );
    expect(sendUpsert).toHaveBeenCalledTimes(2);
    // The id from Resend is kept so its delivery reports can be matched to this email.
    expect(sendUpsert.mock.calls[0][0]).toMatchObject({
      create: { resendId: "re_1", status: "sent" },
    });
    // The caller has already claimed it, so the status is only written at the end.
    expect(nlUpdate).toHaveBeenLastCalledWith({
      where: { id: "n1" },
      data: { status: "sent", sentAt: expect.any(Date) },
    });
  });

  it("counts a Resend error as a failure and keeps going", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValueOnce({ error: { message: "rate limited" } })
      .mockResolvedValueOnce({ error: null });
    const result = await runSend("n1", [person("a"), person("b")], {
      send,
      delayMs: 0,
    });
    expect(result).toEqual({ sent: 1, failed: 1 });
    expect(sendUpsert.mock.calls[0][0]).toMatchObject({
      create: { status: "failed", errorMessage: "rate limited" },
    });
  });

  it("counts a thrown error as a failure too", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockRejectedValue(new Error("network"));
    expect(await runSend("n1", [person("a")], { send, delayMs: 0 })).toEqual({
      sent: 0,
      failed: 1,
    });
  });

  it("goes back to a draft when nobody received it, so it can be retried", async () => {
    sendCount.mockResolvedValue(0);
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ error: { message: "no" } });
    await runSend("n1", [person("a")], { send, delayMs: 0 });
    expect(nlUpdate).toHaveBeenLastCalledWith({
      where: { id: "n1" },
      data: { status: "draft" },
    });
  });

  it("creates a never-expiring unsubscribe link for someone without one", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ error: null });
    await runSend("n1", [person("a", "Ada", null)], { send, delayMs: 0 });
    expect(subUpdate).toHaveBeenCalledWith({
      where: { id: "a" },
      data: {
        unsubscribeToken: expect.stringMatching(/^[0-9a-f]{64}$/),
        unsubscribeTokenExpiresAt: null,
      },
    });
  });

  it("makes an old, expiring unsubscribe link permanent", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ error: null });
    await runSend(
      "n1",
      [{ ...person("a"), unsubscribeTokenExpiresAt: new Date("2026-01-01") }],
      { send, delayMs: 0 },
    );
    expect(subUpdate).toHaveBeenCalledWith({
      where: { id: "a" },
      data: { unsubscribeTokenExpiresAt: null },
    });
    // The same token is kept, so links in earlier emails keep working.
    expect(send.mock.calls[0][0]).toMatchObject({
      headers: {
        "List-Unsubscribe": `<${BASE}/api/newsletter/unsubscribe/one-click?token=tok>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
  });

  it("is not marked as sending once it has finished", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ error: null });
    await runSend("n1", [person("a")], { send, delayMs: 0 });
    expect(isSending("n1")).toBe(false);
  });

  it("refuses a newsletter that does not exist", async () => {
    nlFind.mockResolvedValue(null);
    await expect(runSend("nope", [], { delayMs: 0 })).rejects.toThrow(
      /not found/,
    );
    expect(isSending("nope")).toBe(false);
    expect(nlUpdate).not.toHaveBeenCalled();
  });

  it("lets go of the newsletter when it cannot even be read", async () => {
    nlFind.mockRejectedValue(new Error("database away"));
    await expect(runSend("n1", [], { delayMs: 0 })).rejects.toThrow(
      "database away",
    );
    expect(isSending("n1")).toBe(false);
    expect(nlUpdate).toHaveBeenCalledTimes(1);
  });

  it("keeps the earlier sent date when this run sent nothing", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ error: { message: "no" } });
    await runSend("n1", [person("a")], { send, delayMs: 0 });
    expect(nlUpdate).toHaveBeenLastCalledWith({
      where: { id: "n1" },
      data: { status: "sent" },
    });
  });

  it("reports that it is still alive after each person", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ error: null });
    await runSend("n1", [person("a"), person("b")], { send, delayMs: 0 });
    const beats = nlUpdate.mock.calls.filter(
      ([call]) => "updatedAt" in (call as { data: object }).data,
    );
    expect(beats).toHaveLength(2);
    expect(beats[0][0]).toEqual({
      where: { id: "n1" },
      data: { updatedAt: expect.any(Date) },
    });
  });

  it("gives Resend the same key for the same newsletter and person", async () => {
    await runSend("n1", [person("a")], { delayMs: 0 });
    expect(resendSend).toHaveBeenCalledWith(
      expect.not.objectContaining({ idempotencyKey: expect.anything() }),
      { idempotencyKey: "newsletter/n1/a" },
    );
  });

  it("gives up on a Resend call that never answers and carries on", async () => {
    jest.useFakeTimers();
    try {
      resendSend.mockReturnValueOnce(new Promise(() => undefined));
      const running = runSend("n1", [person("a"), person("b")], { delayMs: 0 });
      await jest.advanceTimersByTimeAsync(SEND_TIMEOUT_MS + 10);
      expect(await running).toEqual({ sent: 1, failed: 1 });
      expect(sendUpsert.mock.calls[0][0]).toMatchObject({
        create: {
          status: "failed",
          errorMessage: "Resend did not answer in time",
        },
      });
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("isStalled", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);

  it("is true only for a send that has been quiet too long", () => {
    const quiet = ago(STALE_AFTER_MS + 1);
    expect(isStalled({ status: "sending", updatedAt: quiet }, now)).toBe(true);
    expect(
      isStalled({ status: "sending", updatedAt: ago(STALE_AFTER_MS) }, now),
    ).toBe(false);
    expect(isStalled({ status: "draft", updatedAt: quiet }, now)).toBe(false);
  });
});

describe("claimSend", () => {
  it("takes a newsletter only if no live send has it, in one statement", async () => {
    expect(await claimSend("n1")).toBe(true);
    const { where, data } = nlUpdateMany.mock.calls[0][0] as {
      where: { OR: [unknown, { updatedAt: { lt: Date } }] };
      data: { status: string; updatedAt: Date };
    };
    expect(where).toEqual({
      id: "n1",
      OR: [
        { status: { not: "sending" } },
        { updatedAt: { lt: expect.any(Date) } },
      ],
    });
    expect(data.status).toBe("sending");
    expect(data.updatedAt.getTime() - where.OR[1].updatedAt.lt.getTime()).toBe(
      STALE_AFTER_MS,
    );
  });

  it("says no when the database changed nothing", async () => {
    nlUpdateMany.mockResolvedValue({ count: 0 });
    expect(await claimSend("n1")).toBe(false);
  });
});

describe("settleSend", () => {
  it("marks it sent without touching the date unless one is given", async () => {
    await settleSend("n1");
    expect(nlUpdate).toHaveBeenCalledWith({
      where: { id: "n1" },
      data: { status: "sent" },
    });
  });
});

describe("sendTest", () => {
  it("sends one copy marked as a test and records nothing", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ error: null });
    await sendTest(newsletter, "me@example.com", send);
    expect(send.mock.calls[0][0]).toMatchObject({
      to: "me@example.com",
      subject: "[Test] October",
    });
    expect(sendUpsert).not.toHaveBeenCalled();
  });

  it("reports a send error", async () => {
    const send = jest
      .fn<(...a: unknown[]) => Promise<SendResult>>()
      .mockResolvedValue({ error: { message: "bad key" } });
    await expect(sendTest(newsletter, "me@example.com", send)).rejects.toThrow(
      "bad key",
    );
  });
});

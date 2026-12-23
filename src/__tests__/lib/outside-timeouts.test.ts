/** @jest-environment node */
// Each outside service here "hangs": it accepts the call and never answers.
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { createServer, type Socket } from "node:net";
import type { AddressInfo } from "node:net";
import { S3Client } from "@aws-sdk/client-s3";

const silence = () => new Promise<never>(() => undefined);

jest.mock("@/lib/db", () => ({
  db: {
    newsletterSubscriber: {
      findUnique: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
    },
  },
}));

jest.mock("resend", () => ({
  Resend: class {
    emails = { send: silence };
    domains = {
      list: silence,
      get: silence,
      create: silence,
      verify: silence,
    };
  },
}));

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("CAPTCHA check", () => {
  it("gives up after 5 seconds and answers false", async () => {
    const { verifyCaptcha } = await import("@/lib/security");
    // AbortSignal.timeout ignores Jest's fake clock, so hand back a much shorter one.
    const real = AbortSignal.timeout.bind(AbortSignal);
    const timeout = jest
      .spyOn(AbortSignal, "timeout")
      .mockImplementation(() => real(20));
    jest.spyOn(global, "fetch").mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
        }),
    );
    jest.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(verifyCaptcha("token")).resolves.toBe(false);
    expect(timeout).toHaveBeenCalledWith(5000);
  });
});

describe("Resend calls", () => {
  it.each([
    ["confirmation email", "throws"],
    ["welcome email", "throws"],
    ["owner notification", "throws"],
    ["domain setup", null],
    ["domain status", null],
    ["domain verification", false],
  ])("gives up on the %s", async (what, outcome) => {
    const resend = await import("@/lib/resend");
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    jest.useFakeTimers();
    const calls: Record<string, () => Promise<unknown>> = {
      "confirmation email": () =>
        resend.sendConfirmationEmail("a@example.com", "A", "t"),
      "welcome email": () =>
        resend.sendWelcomeEmail("a@example.com", "A", "u", "p"),
      "owner notification": () => resend.sendAdminNotification("a@example.com"),
      "domain setup": () => resend.setupEmailAuthentication(),
      "domain status": () => resend.getEmailAuthenticationStatus(),
      "domain verification": () => resend.verifyEmailAuthentication(),
    };

    const result = calls[what]();
    const check =
      outcome === "throws"
        ? expect(result).rejects.toThrow("Resend did not answer in time")
        : expect(result).resolves.toBe(outcome);
    // 10 seconds a call. Setting up makes two: look for the domain, then create it.
    await jest.advanceTimersByTimeAsync(
      what === "domain setup" ? 20_000 : 10_000,
    );
    await check;
  });
});

describe("image storage", () => {
  it("turns a request that gets no answer into an error", async () => {
    Object.assign(process.env, {
      R2_ACCOUNT_ID: "x",
      R2_ACCESS_KEY_ID: "x",
      R2_SECRET_ACCESS_KEY: "x",
      R2_MEDIA_BUCKET: "x",
      R2_MEDIA_PUBLIC_URL: "https://example.com",
    });
    const { deleteObject } = await import("@/lib/storage");
    // Borrow the client the site builds, without letting it call the real service.
    const send = jest
      .spyOn(S3Client.prototype, "send")
      .mockImplementation((async () => undefined) as never);
    await deleteObject("uploads/a.png");
    const client = send.mock.contexts[0] as S3Client;

    const handler = client.config.requestHandler as unknown as {
      handle: (request: object, options: object) => Promise<unknown>;
      configProvider: Promise<object>;
      destroy: () => void;
    };
    await expect(handler.configProvider).resolves.toMatchObject({
      connectionTimeout: 5000,
      requestTimeout: 30000,
      throwOnRequestTimeout: true,
    });

    const sockets: Socket[] = [];
    const server = createServer((socket) => sockets.push(socket));
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    try {
      const request = {
        protocol: "http:",
        hostname: "127.0.0.1",
        port: (server.address() as AddressInfo).port,
        method: "GET",
        path: "/",
        headers: {},
        query: {},
      };
      // Same handler and settings, with the 30 seconds shortened for the test.
      await expect(
        handler.handle(request, { requestTimeout: 100 }),
      ).rejects.toMatchObject({ name: "TimeoutError" });
    } finally {
      handler.destroy();
      sockets.forEach((s) => s.destroy());
      server.close();
    }
  });
});

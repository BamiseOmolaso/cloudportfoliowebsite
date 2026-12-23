/** @jest-environment node */
// Admin requests that look and requests that change are limited separately.
import { describe, it, expect, beforeAll, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";

// No Redis: the real limiters count in memory.
jest.mock("@/lib/redis-client", () => ({ getRedisClient: () => null }));
// Not used here, and its DOM library does not load in this test environment.
jest.mock("@/lib/sanitize-server", () => ({ sanitizeHtmlServer: String }));
// Sign-in is tested elsewhere; here every request is the admin's.
jest.mock("@/lib/auth-middleware", () => ({
  withAuth:
    (handler: (req: NextRequest, user: unknown) => Promise<NextResponse>) =>
    (req: NextRequest) =>
      handler(req, { id: "1", email: "admin@example.com", role: "admin" }),
}));

let route: (req: NextRequest) => Promise<NextResponse>;

beforeAll(async () => {
  const { secureAdminRoute } = await import("@/lib/api-security");
  route = secureAdminRoute(async () => NextResponse.json({ ok: true }));
});

// Each test uses its own visitor address, so their counts do not mix.
const call = async (method: string, ip: string) => {
  const res = await route(
    new NextRequest("http://localhost/api/admin/test", {
      method,
      headers: { "cf-connecting-ip": ip },
    }),
  );
  return res.status;
};

const repeat = async (times: number, method: string, ip: string) => {
  const statuses = new Set<number>();
  for (let i = 0; i < times; i++) statuses.add(await call(method, ip));
  return Array.from(statuses);
};

describe("secureAdminRoute rate limits", () => {
  it("refuses the 51st change in an hour but not the 51st read", async () => {
    expect(await repeat(50, "POST", "writer")).toEqual([200]);
    expect(await call("POST", "writer")).toBe(429);
    expect(await repeat(51, "GET", "reader")).toEqual([200]);
  });

  it.each(["PUT", "PATCH", "DELETE"])(
    "counts %s with the other changes",
    async (method) => {
      await repeat(50, "POST", `writer-${method}`);
      expect(await call(method, `writer-${method}`)).toBe(429);
    },
  );

  it("does not let used-up changes block reading", async () => {
    await repeat(51, "DELETE", "a");
    expect(await call("GET", "a")).toBe(200);
    expect(await call("HEAD", "a")).toBe(200);
  });

  it("does not let used-up reads block a change", async () => {
    expect(await repeat(1500, "GET", "b")).toEqual([200]);
    expect(await call("GET", "b")).toBe(429);
    expect(await call("HEAD", "b")).toBe(429);
    expect(await call("POST", "b")).toBe(200);
  });

  it("allows an hour of checking every five seconds", async () => {
    jest.useFakeTimers();
    try {
      const statuses = new Set<number>();
      for (let seconds = 0; seconds < 60 * 60; seconds += 5) {
        statuses.add(await call("GET", "poller"));
        jest.advanceTimersByTime(5000);
      }
      expect(Array.from(statuses)).toEqual([200]);
    } finally {
      jest.useRealTimers();
    }
  });
});

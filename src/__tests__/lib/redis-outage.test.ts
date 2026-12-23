/** @jest-environment node */
// The real Redis library against a tiny local server that accepts and never answers.
import { afterAll, beforeAll, describe, expect, it, jest } from "@jest/globals";
import { createServer, type Server, type Socket } from "node:net";
import type { AddressInfo } from "node:net";
import { RateLimiter } from "@/lib/rate-limit";
import { getRedisClient } from "@/lib/redis-client";

const env = process.env as Record<string, string | undefined>;
const saved = { NODE_ENV: env.NODE_ENV, REDIS_URL: env.REDIS_URL };
const sockets: Socket[] = [];
let server: Server;
let connections = 0;

beforeAll(async () => {
  server = createServer((socket) => {
    connections++;
    sockets.push(socket);
    socket.on("error", () => undefined);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  env.NODE_ENV = "production";
  env.REDIS_URL = `redis://127.0.0.1:${(server.address() as AddressInfo).port}`;
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  // The in-memory limiter's clean-up timer would otherwise keep this test file running.
  const every = global.setInterval;
  jest
    .spyOn(global, "setInterval")
    .mockImplementation(((task: () => void, ms: number) =>
      every(task, ms).unref()) as unknown as typeof setInterval);
});

afterAll(() => {
  Object.assign(env, saved);
  if (saved.REDIS_URL === undefined) delete env.REDIS_URL;
  sockets.forEach((s) => s.destroy());
  server.close();
  jest.restoreAllMocks();
});

describe("when Redis does not answer", () => {
  it("falls back, leaves Redis alone for 60 seconds, then tries again", async () => {
    const limiter = new RateLimiter({ maxRequests: 2, windowMs: 3_600_000 });

    // First check: waits at most about 2 seconds, then counts in memory.
    const started = Date.now();
    await expect(limiter.check("a")).resolves.toMatchObject({
      success: true,
      remaining: 1,
    });
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(connections).toBe(1);

    // Meanwhile Redis is not touched, and the limit still holds.
    const second = Date.now();
    expect(getRedisClient()).toBeNull();
    await expect(limiter.check("a")).resolves.toMatchObject({ success: true });
    await expect(limiter.check("a")).resolves.toMatchObject({ success: false });
    expect(Date.now() - second).toBeLessThan(500);
    expect(connections).toBe(1);

    // A minute later a fresh client has another go.
    const later = Date.now() + 60_001;
    const clock = jest.spyOn(Date, "now").mockReturnValue(later);
    await expect(limiter.check("a")).resolves.toMatchObject({ success: false });
    clock.mockRestore();
    expect(connections).toBe(2);
  }, 10_000);
});

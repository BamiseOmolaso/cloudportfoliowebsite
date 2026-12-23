/** @jest-environment node */
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { audit, type AuditEntry } from "@/lib/audit";

const entry: AuditEntry = {
  userId: "user-1",
  userEmail: "admin@example.com",
  action: "blog_post_created",
  resourceType: "BlogPost",
  resourceId: "post-1",
  details: { title: "Two\nlines" },
  ipAddress: null,
  userAgent: null,
};

afterEach(() => {
  jest.restoreAllMocks();
});

const written = () => {
  const info = jest.spyOn(console, "info").mockImplementation(() => undefined);
  return () => {
    expect(info).toHaveBeenCalledTimes(1);
    const line = String(info.mock.calls[0]?.[0]);
    expect(line.startsWith("AUDIT ")).toBe(true);
    expect(line).not.toContain("\n");
    return JSON.parse(line.slice("AUDIT ".length));
  };
};

describe("audit", () => {
  it("writes one line that can be read back, with the time", () => {
    const read = written();
    audit(entry);
    expect(read()).toEqual({ ...entry, timestamp: expect.any(String) });
  });

  it("keeps the rest of the record when the details cannot be written", () => {
    const read = written();
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(() => audit({ ...entry, details: loop })).not.toThrow();
    expect(read()).toMatchObject({
      action: "blog_post_created",
      details: "could not be written",
    });
  });

  it("does not throw when logging itself fails", () => {
    jest.spyOn(console, "info").mockImplementation(() => {
      throw new Error("closed");
    });
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => audit(entry)).not.toThrow();
  });
});

describe("the production build", () => {
  it("keeps console.info, so the audit log is not stripped out", () => {
    const env = process.env as Record<string, string | undefined>;
    const before = env.NODE_ENV;
    env.NODE_ENV = "production";
    try {
      jest.isolateModules(() => {
        const config = jest.requireActual("../../../next.config.js") as {
          compiler: { removeConsole: { exclude: string[] } };
        };
        expect(config.compiler.removeConsole.exclude).toContain("info");
      });
    } finally {
      env.NODE_ENV = before;
    }
  });
});

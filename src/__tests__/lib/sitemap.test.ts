import { existsSync } from "fs";
import { join } from "path";

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { db } from "@/lib/db";

jest.mock("@/lib/db", () => ({
  db: {
    blogPost: { findMany: jest.fn() },
    project: { findMany: jest.fn() },
  },
}));

const blogPost = db.blogPost as unknown as { findMany: jest.Mock };
const project = db.project as unknown as { findMany: jest.Mock };

const BASE = "https://example.com";
const updatedAt = new Date("2026-12-01T00:00:00Z");
const before = process.env.NEXT_PUBLIC_SITE_URL;

beforeEach(() => {
  process.env.NEXT_PUBLIC_SITE_URL = BASE;
  blogPost.findMany.mockResolvedValue([{ slug: "a & b", updatedAt }]);
  project.findMany.mockResolvedValue([{ slug: "platform", updatedAt }]);
});
afterAll(() => {
  process.env.NEXT_PUBLIC_SITE_URL = before;
});

describe("sitemap", () => {
  it("lists published posts and projects, and asks for nothing else", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${BASE}/blog/a%20%26%20b`);
    expect(urls).toContain(`${BASE}/projects/platform`);
    for (const model of [blogPost, project]) {
      expect(model.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: "published" } }),
      );
    }
  });

  it("only lists fixed pages that exist, and no private ones", async () => {
    const paths = (await sitemap())
      .map((e) => e.url.slice(BASE.length))
      .filter((p) => !/^\/(blog|projects)\//.test(p));
    for (const path of paths) {
      expect(existsSync(join(process.cwd(), "src/app", path, "page.tsx"))).toBe(
        true,
      );
      expect(path).not.toMatch(/admin|login|unsubscribe|preferences|confirm/);
    }
  });

  it("is named in robots.txt", () => {
    expect(robots().sitemap).toBe(`${BASE}/sitemap.xml`);
  });
});

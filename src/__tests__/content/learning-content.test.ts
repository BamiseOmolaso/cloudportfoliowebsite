/** Rules for the Learning page and the depth under the platform project. */
import { existsSync } from "node:fs";
import { join } from "node:path";
import * as platform from "@/content/platform";
import {
  activeProjects,
  experience,
  hostingStory,
  labsStory,
  projectSlug,
  projects,
  timeline,
} from "@/content/portfolio";
import { SECTIONS } from "@/content/sections";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const all = JSON.stringify([
  platform,
  activeProjects,
  hostingStory,
  labsStory,
  timeline,
]);

describe("timeline", () => {
  it("is stored oldest first, by the year each entry began", () => {
    const years = timeline.entries.map((e) => Number(e.year));
    expect(years).toEqual([...years].sort((a, b) => a - b));
    // Within a year, entries that name a month are in month order.
    for (const y of Array.from(new Set(years))) {
      const months = timeline.entries
        .filter((e) => e.year === String(y))
        .map((e) => MONTHS.indexOf(e.when.slice(0, 3)))
        .filter((m) => m >= 0);
      expect(months).toEqual([...months].sort((a, b) => a - b));
    }
  });

  it("puts each entry under the year it began, once", () => {
    for (const e of timeline.entries)
      expect(e.when.match(/\d{4}/)?.[0]).toBe(e.year);
    const titles = timeline.entries.map((e) => e.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("gives the same dates as the About page", () => {
    for (const org of ["AMDARI", "NextWork"]) {
      const job = experience.find((e) => e.org.startsWith(org));
      const entry = timeline.entries.find((e) => e.title.includes(org));
      expect(entry?.when).toBe(job?.when);
    }
  });
});

describe("links and pictures", () => {
  const hrefs = Array.from(all.matchAll(/"href":"([^"]+)"/g), (m) => m[1]);
  const pages = ["/data", "/learning"];

  it("only lead to pages, projects and sections that exist", () => {
    const slugs = projects.map((p) => `/projects/${projectSlug(p.title)}`);
    const anchors = [
      ...SECTIONS.learning.map((s) => s.id),
      "terraform", // the id the Terraform journey uses
    ];
    for (const h of hrefs.filter((h) => !h.startsWith("https://"))) {
      const [page, anchor] = h.split("#");
      expect([...pages, ...slugs]).toContain(page);
      if (anchor) expect(anchors).toContain(anchor);
    }
  });

  it("point at guides that are in this repository", () => {
    const guides = hrefs.filter((h) => h.includes("/blob/main/"));
    expect(guides.length).toBeGreaterThan(8);
    for (const g of guides)
      expect([
        g,
        existsSync(join(process.cwd(), g.split("/blob/main/")[1])),
      ]).toEqual([g, true]);
  });

  it("use pictures that exist and are described", () => {
    for (const { image } of activeProjects.items.filter((p) => p.image)) {
      expect(existsSync(join(process.cwd(), "public", image!.src))).toBe(true);
      expect(image!.alt.length).toBeGreaterThan(30);
    }
  });
});

describe("honest wording", () => {
  it("does not claim for the live site what only the lab has", () => {
    const live = JSON.stringify([platform, hostingStory]).toLowerCase();
    expect(live).toContain("not highly available");
    expect(live).not.toMatch(/canary|multi-region|zero.downtime|auto.?scal/);
  });

  it("follows the public-repository and plain-word rules", () => {
    const text = all.toLowerCase();
    expect(text).not.toMatch(/\b\d{1,3}(\.\d{1,3}){3}\b/);
    expect(text).not.toMatch(
      /upperspring|upper spring|wedding|dataexpress|reddington/,
    );
    expect(text).not.toMatch(
      /\b(seamless(ly)?|elevate|unleash|next-gen|game-changer|delve|tapestry|leverage|cutting-edge|world-class|passionate)\b/,
    );
    expect(text).not.toContain("!");
  });
});

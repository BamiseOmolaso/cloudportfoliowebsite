import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { getSiteUrl } from "@/lib/site-url";

// Read on each request, so a post published in the admin is listed straight away.
export const dynamic = "force-dynamic";

/** Public pages only: no admin, login, or the pages reached from an email link. */
const PAGES = [
  "",
  "/about",
  "/blog",
  "/cloud",
  "/contact",
  "/cv",
  "/data",
  "/learning",
  "/newsletter",
  "/privacy-policy",
  "/projects",
];

/** The list of pages search engines read, served at /sitemap.xml. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const published = {
    where: { status: "published" },
    select: { slug: true, updatedAt: true },
    orderBy: { slug: "asc" as const },
  };
  const [posts, projects] = await Promise.all([
    db.blogPost.findMany(published),
    db.project.findMany(published),
  ]);

  const base = getSiteUrl();
  const entry =
    (folder: string) => (item: { slug: string; updatedAt: Date }) => ({
      url: `${base}/${folder}/${encodeURIComponent(item.slug)}`,
      lastModified: item.updatedAt,
    });

  return [
    ...PAGES.map((path) => ({ url: `${base}${path}` })),
    ...projects.map(entry("projects")),
    ...posts.map(entry("blog")),
  ];
}

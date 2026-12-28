import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { secureAdminRoute, handleError } from "@/lib/api-security";
import { MIN_QUERY, searchSite, type Entry } from "@/content/search";

export const dynamic = "force-dynamic";

const MAX_QUERY = 100;
/** Posts and projects are stored as HTML; search the words only. */
const wordsOf = (html: string | null) =>
  (html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Where a piece of the site's text can be edited: ?q=the words. */
export const GET = secureAdminRoute(async (request: NextRequest) => {
  try {
    const q = (new URL(request.url).searchParams.get("q") ?? "")
      .trim()
      .slice(0, MAX_QUERY);
    if (q.length < MIN_QUERY) return NextResponse.json([]);
    const select = { id: true, title: true, excerpt: true, content: true };
    const [rows, projects, posts] = await Promise.all([
      db.siteContent.findMany(),
      db.project.findMany({ select }),
      db.blogPost.findMany({ select }),
    ]);
    const entry =
      (place: string, path: string) =>
      (e: (typeof projects)[number]): Entry => ({
        place,
        title: e.title,
        texts: [wordsOf(e.excerpt), wordsOf(e.content)],
        href: `/admin/${path}/edit/${e.id}`,
      });
    return NextResponse.json(
      searchSite(q, Object.fromEntries(rows.map((r) => [r.key, r.value])), [
        ...projects.map(entry("Projects", "projects")),
        ...posts.map(entry("Blog", "blog")),
      ]),
    );
  } catch (error) {
    return handleError(error, "Failed to search");
  }
});

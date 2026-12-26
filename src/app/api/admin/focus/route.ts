import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { secureAdminRoute, handleError } from "@/lib/api-security";
import {
  FOCUS_KEY,
  MARKS_KEY,
  defaultMark,
  focusOf,
  markKey,
  marksOf,
  type MarkKind,
} from "@/content/focus";

export const dynamic = "force-dynamic";

const audience = z.enum(["both", "cloud", "data"]);
const putSchema = z.object({
  focus: audience.optional(),
  marks: z.record(z.string().max(300), audience).optional(),
});

/** The projects, posts and CVs that can be marked, each with the version it belongs to by default. */
async function markable() {
  const [projects, posts, cvs] = await Promise.all([
    db.project.findMany({
      select: { slug: true, title: true },
      orderBy: { title: "asc" },
    }),
    db.blogPost.findMany({
      select: { slug: true, title: true },
      orderBy: { title: "asc" },
    }),
    db.cv.findMany({
      select: { id: true, name: true },
      orderBy: { position: "asc" },
    }),
  ]);
  const item = (kind: MarkKind, id: string, title: string) => ({
    key: markKey(kind, id),
    kind,
    title,
    audience: defaultMark(kind, id, title),
  });
  return [
    ...projects.map((p) => item("project", p.slug, p.title)),
    ...posts.map((p) => item("post", p.slug, p.title)),
    ...cvs.map((c) => item("cv", c.id, c.name)),
  ];
}

async function savedEdits(): Promise<Record<string, string>> {
  const rows = await db.siteContent.findMany({
    where: { key: { in: [FOCUS_KEY, MARKS_KEY] } },
  });
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export const GET = secureAdminRoute(async () => {
  try {
    const [items, edits] = await Promise.all([markable(), savedEdits()]);
    const marks = marksOf(edits);
    return NextResponse.json({
      focus: focusOf(edits),
      items: items.map((i) => ({ ...i, audience: marks[i.key] ?? i.audience })),
    });
  } catch (error) {
    return handleError(error, "Failed to load the site focus");
  }
});

export const PUT = secureAdminRoute(async (request: NextRequest) => {
  try {
    const { focus, marks } = putSchema.parse(await request.json());
    // The default is stored as no row at all, like every other edit.
    const write = (key: string, value: string | null) =>
      value === null
        ? db.siteContent.deleteMany({ where: { key } })
        : db.siteContent.upsert({
            where: { key },
            update: { value },
            create: { key, value },
          });
    const writes = [];
    if (focus) writes.push(write(FOCUS_KEY, focus === "both" ? null : focus));
    if (marks) {
      const [items, edits] = await Promise.all([markable(), savedEdits()]);
      const now = { ...marksOf(edits), ...marks };
      // Only things that exist, and only where the choice differs from the default.
      const keep = items.flatMap((i) =>
        now[i.key] && now[i.key] !== i.audience ? [[i.key, now[i.key]]] : [],
      );
      writes.push(
        write(
          MARKS_KEY,
          keep.length ? JSON.stringify(Object.fromEntries(keep)) : null,
        ),
      );
    }
    await db.$transaction(writes);
    return NextResponse.json({ saved: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.issues },
        { status: 400 },
      );
    }
    return handleError(error, "Failed to save the site focus");
  }
});

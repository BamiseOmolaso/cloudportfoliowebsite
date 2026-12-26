import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { secureAdminRoute, handleError } from "@/lib/api-security";
import {
  PLACES,
  describeChange,
  fitsSite,
  replacedBy,
  type Change,
} from "@/content/history";
import { saveEdits } from "@/lib/content-history";

export const dynamic = "force-dynamic";

/** How many saves one screen shows. */
const SHOWN = 50;
const changesOf = (json: unknown) => json as Change[];

/** Saves, newest first: all of them, or one page's with ?page=. */
export const GET = secureAdminRoute(async (request: NextRequest) => {
  try {
    const page = new URL(request.url).searchParams.get("page");
    const [saves, rows] = await Promise.all([
      db.siteContentHistory.findMany({
        where: page ? { page } : {},
        orderBy: { createdAt: "desc" },
        take: SHOWN,
      }),
      db.siteContent.findMany(),
    ]);
    const now = new Map(rows.map((r) => [r.key, r.value]));
    const stored = Object.fromEntries(now);
    return NextResponse.json(
      saves.map((s) => {
        const changes = changesOf(s.changes);
        const current = (c: Change) => now.get(c.key) ?? null;
        return {
          id: s.id,
          page: PLACES.find((p) => p.id === s.page)?.title ?? s.page,
          at: s.createdAt,
          changes: changes.map((c) => describeChange(c, stored)),
          /** The site already shows what was there before this save. */
          undone: changes.every((c) => current(c) === c.before),
          changedSince: changes.some((c) => current(c) !== c.after),
        };
      }),
    );
  } catch (error) {
    return handleError(error, "Failed to load the history");
  }
});

/** Put back what a save replaced. This is a save too, so it can be undone the same way. */
export const POST = secureAdminRoute(async (request: NextRequest) => {
  try {
    const { id } = z
      .object({ id: z.string().max(64) })
      .parse(await request.json());
    const save = await db.siteContentHistory.findUnique({ where: { id } });
    if (!save)
      return NextResponse.json(
        { error: "That save is no longer kept" },
        { status: 404 },
      );
    const changes = changesOf(save.changes);
    // An edit to one text of a list does nothing once the whole list has been saved.
    const keys = changes.map((c) => c.key);
    const lists = changes.flatMap((c) => replacedBy(c.key) ?? []);
    const replaced = await db.siteContent.findMany({
      where: { key: { in: lists.filter((k) => !keys.includes(k)) } },
    });
    if (replaced.length > 0 || !changes.every((c) => fitsSite(c.key, c.before)))
      return NextResponse.json(
        {
          error:
            "The site has changed since then, so this can't be put back. Nothing was changed.",
        },
        { status: 409 },
      );
    await saveEdits(
      save.page,
      changes.map((c) => ({ key: c.key, value: c.before })),
    );
    return NextResponse.json({ restored: changes.length });
  } catch (error) {
    if (error instanceof z.ZodError)
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    return handleError(error, "Failed to restore");
  }
});

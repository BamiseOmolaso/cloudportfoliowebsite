import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import type { Change } from "@/content/history";

/** How many saves are kept; older ones are removed as new ones are made. */
export const KEEP_SAVES = 200;

export interface Edit {
  key: string;
  /** null removes the edit, so the text in the code shows again. */
  value: string | null;
}

/**
 * The only way the admin writes to `site_content`: it saves the edits and, in the same
 * transaction, what each one replaced. So nothing is saved without a way back.
 */
export async function saveEdits(page: string, edits: Edit[]): Promise<void> {
  if (edits.length === 0) return;
  const rows = await db.siteContent.findMany({
    where: { key: { in: edits.map((e) => e.key) } },
  });
  const now = new Map(rows.map((r) => [r.key, r.value]));
  const changes: Change[] = edits
    .map(({ key, value }) => ({
      key,
      before: now.get(key) ?? null,
      after: value,
    }))
    .filter((c) => c.before !== c.after);
  if (changes.length === 0) return;

  const old = await db.siteContentHistory.findMany({
    select: { id: true },
    orderBy: { createdAt: "desc" },
    skip: KEEP_SAVES - 1,
  });
  await db.$transaction([
    ...changes.map(({ key, after }) =>
      after === null
        ? db.siteContent.deleteMany({ where: { key } })
        : db.siteContent.upsert({
            where: { key },
            update: { value: after },
            create: { key, value: after },
          }),
    ),
    db.siteContentHistory.create({
      data: {
        id: randomUUID(),
        page,
        changes: changes.map((c) => ({ ...c })),
      },
    }),
    ...(old.length
      ? [
          db.siteContentHistory.deleteMany({
            where: { id: { in: old.map((o) => o.id) } },
          }),
        ]
      : []),
  ]);
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { secureAdminRoute, handleError } from "@/lib/api-security";
import { docxOf } from "@/lib/cv";
import { cvNotFound, cvView, readCvUpload } from "@/lib/cv-admin";
import { deleteObject, putObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const changes = z
  .object({
    name: z.string().trim().min(1).max(80),
    summary: z.string().trim().max(300),
    tags: z.array(z.string().trim().min(1).max(30)).max(8),
    visible: z.boolean(),
    move: z.enum(["up", "down"]),
  })
  .partial()
  .strict();

/** Swap a CV with its neighbour in the list. */
async function move(id: string, direction: "up" | "down") {
  const all = await db.cv.findMany({ orderBy: { position: "asc" } });
  const from = all.findIndex((c) => c.id === id);
  const to = from + (direction === "up" ? -1 : 1);
  if (from < 0 || to < 0 || to >= all.length) return;
  [all[from], all[to]] = [all[to], all[from]];
  // Renumber only the rows whose place changed.
  await db.$transaction(
    all.flatMap((c, position) =>
      c.position === position
        ? []
        : [db.cv.update({ where: { id: c.id }, data: { position } })],
    ),
  );
}

/** Change a CV's wording, show or hide it, or move it. */
async function patchHandler(request: NextRequest, id: string) {
  try {
    const parsed = changes.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    if (!(await db.cv.findUnique({ where: { id } }))) return cvNotFound();
    const { move: direction, ...data } = parsed.data;
    if (direction) await move(id, direction);
    if (Object.keys(data).length) await db.cv.update({ where: { id }, data });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to save the CV");
  }
}

/** Replace the PDF. The file keeps its address, so links already shared still work. */
async function putHandler(request: NextRequest, id: string) {
  try {
    const cv = await db.cv.findUnique({ where: { id } });
    if (!cv) return cvNotFound();
    const upload = await readCvUpload(request);
    if (upload instanceof NextResponse) return upload;
    await putObject(cv.key, upload.bytes, "application/pdf", "no-cache");
    const saved = await db.cv.update({
      where: { id },
      data: { size: upload.bytes.length, fileUpdatedAt: new Date() },
    });
    return NextResponse.json(cvView(saved));
  } catch (error) {
    return handleError(error, "Failed to replace the PDF");
  }
}

/** Remove the files from storage and the CV from the list. */
async function deleteHandler(id: string) {
  try {
    const cv = await db.cv.findUnique({ where: { id } });
    if (!cv) return cvNotFound();
    if (cv.docxUpdatedAt) await deleteObject(docxOf(cv.key));
    await deleteObject(cv.key);
    await db.cv.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to delete the CV");
  }
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return secureAdminRoute((req) => patchHandler(req, id))(request);
}

export async function PUT(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return secureAdminRoute((req) => putHandler(req, id))(request);
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return secureAdminRoute(() => deleteHandler(id))(request);
}

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { secureAdminRoute, handleError } from "@/lib/api-security";
import { cvKey, parseTags } from "@/lib/cv";
import { cvView, readCvUpload } from "@/lib/cv-admin";
import { publicUrlFor, putObject, storageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Every CV, shown or hidden, in the order the site lists them. */
export const GET = secureAdminRoute(async () => {
  try {
    const cvs = await db.cv.findMany({ orderBy: { position: "asc" } });
    return NextResponse.json({ storage: storageMode(), cvs: cvs.map(cvView) });
  } catch (error) {
    return handleError(error, "Failed to load the CVs");
  }
});

/** Add a CV (multipart: name, summary, tags, file). It starts hidden. */
export const POST = secureAdminRoute(async (request: NextRequest) => {
  try {
    const upload = await readCvUpload(request);
    if (upload instanceof NextResponse) return upload;
    const text = (field: string, max: number) =>
      String(upload.form.get(field) ?? "")
        .trim()
        .slice(0, max);
    const name = text("name", 80);
    if (!name)
      return NextResponse.json(
        { error: "Give the CV a name." },
        { status: 400 },
      );

    const others = await db.cv.findMany({
      select: { key: true, position: true },
    });
    const key = cvKey(
      name,
      others.map((o) => o.key),
    );
    // The row first: its unique key is what stops two CVs writing to one file.
    const created = await db.cv.create({
      data: {
        name,
        summary: text("summary", 300),
        tags: parseTags(upload.form.get("tags")),
        key,
        url: publicUrlFor(key),
        size: upload.bytes.length,
        visible: false,
        position: Math.max(-1, ...others.map((o) => o.position)) + 1,
      },
    });
    try {
      await putObject(key, upload.bytes, "application/pdf", "no-cache");
    } catch (error) {
      await db.cv.delete({ where: { id: created.id } });
      throw error;
    }
    return NextResponse.json(cvView(created), { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to add the CV");
  }
});

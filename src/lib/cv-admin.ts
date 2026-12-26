import { NextRequest, NextResponse } from "next/server";
import type { Cv } from "@prisma/client";
import { MAX_CV_BYTES, cvHref, docxOf, isDocx, isPdf } from "@/lib/cv";
import { storageMode } from "@/lib/storage";

/** One CV as the admin screen reads it. */
export const cvView = (c: Cv) => ({
  id: c.id,
  name: c.name,
  summary: c.summary,
  tags: c.tags,
  href: cvHref(c.url, c.fileUpdatedAt),
  size: c.size,
  visible: c.visible,
  file_updated_at: c.fileUpdatedAt.toISOString(),
  docx: c.docxUpdatedAt && {
    href: cvHref(docxOf(c.url), c.docxUpdatedAt),
    size: c.docxSize,
    updated_at: c.docxUpdatedAt.toISOString(),
    // Changed before the PDF was: the two may no longer say the same thing.
    older: c.docxUpdatedAt < c.fileUpdatedAt,
  },
});

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export const cvNotFound = () => fail("CV not found", 404);

const FORMATS = {
  pdf: {
    ok: isPdf,
    choose: "Choose a PDF to upload.",
    wrong: "Use a PDF file.",
  },
  docx: {
    ok: isDocx,
    choose: "Choose a Word file to upload.",
    wrong: "Use a Word file (.docx) without macros.",
  },
};

/** The uploaded form and its file, or the response that explains why not. */
export async function readCvUpload(
  request: NextRequest,
  format: keyof typeof FORMATS = "pdf",
): Promise<{ form: FormData; bytes: Buffer } | NextResponse> {
  if (storageMode() === "none")
    return fail("File storage is not set up on this server yet.", 503);
  const rules = FORMATS[format];
  const tooBig = "The CV is larger than 5 MB.";
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_CV_BYTES + 64 * 1024) return fail(tooBig, 413);
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail(rules.choose, 400);
  if (file.size > MAX_CV_BYTES) return fail(tooBig, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!rules.ok(bytes)) return fail(rules.wrong, 415);
  return { form, bytes: Buffer.from(bytes) };
}

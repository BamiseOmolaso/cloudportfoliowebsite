import { NextRequest, NextResponse } from "next/server";
import type { Cv } from "@prisma/client";
import { MAX_CV_BYTES, cvHref, isPdf } from "@/lib/cv";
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
});

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/** The uploaded form and its PDF, or the response that explains why not. */
export async function readCvUpload(
  request: NextRequest,
): Promise<{ form: FormData; bytes: Buffer } | NextResponse> {
  if (storageMode() === "none")
    return fail("File storage is not set up on this server yet.", 503);
  const tooBig = "The CV is larger than 5 MB.";
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_CV_BYTES + 64 * 1024) return fail(tooBig, 413);
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail("Choose a PDF to upload.", 400);
  if (file.size > MAX_CV_BYTES) return fail(tooBig, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdf(bytes)) return fail("Use a PDF file.", 415);
  return { form, bytes: Buffer.from(bytes) };
}

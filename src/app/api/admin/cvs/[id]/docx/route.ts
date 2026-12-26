import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { secureAdminRoute, handleError } from "@/lib/api-security";
import { DOCX_TYPE, docxOf } from "@/lib/cv";
import { cvNotFound, cvView, readCvUpload } from "@/lib/cv-admin";
import { deleteObject, putObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Add or replace a CV's Word file. It sits next to the PDF, with the same name. */
async function putHandler(request: NextRequest, id: string) {
  try {
    const cv = await db.cv.findUnique({ where: { id } });
    if (!cv) return cvNotFound();
    const upload = await readCvUpload(request, "docx");
    if (upload instanceof NextResponse) return upload;
    const key = docxOf(cv.key);
    await putObject(key, upload.bytes, DOCX_TYPE, "no-cache", {
      download: true,
    });
    const saved = await db.cv.update({
      where: { id },
      data: { docxSize: upload.bytes.length, docxUpdatedAt: new Date() },
    });
    return NextResponse.json(cvView(saved));
  } catch (error) {
    return handleError(error, "Failed to save the Word file");
  }
}

/** Remove the Word file. The PDF and the CV stay. */
async function deleteHandler(id: string) {
  try {
    const cv = await db.cv.findUnique({ where: { id } });
    if (!cv) return cvNotFound();
    await deleteObject(docxOf(cv.key));
    const saved = await db.cv.update({
      where: { id },
      data: { docxSize: null, docxUpdatedAt: null },
    });
    return NextResponse.json(cvView(saved));
  } catch (error) {
    return handleError(error, "Failed to remove the Word file");
  }
}

export async function PUT(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return secureAdminRoute((req) => putHandler(req, id))(request);
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return secureAdminRoute(() => deleteHandler(id))(request);
}

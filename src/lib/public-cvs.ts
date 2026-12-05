import { db } from "@/lib/db";
import { cvHref } from "@/lib/cv";
import type { PublicCv } from "@/components/portfolio/CvList";

/** The CVs switched on in the admin. If the database cannot be reached, none are listed. */
export async function getVisibleCvs(): Promise<PublicCv[]> {
  try {
    const rows = await db.cv.findMany({
      where: { visible: true },
      orderBy: { position: "asc" },
    });
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      summary: c.summary,
      tags: c.tags,
      href: cvHref(c.url, c.fileUpdatedAt),
      updated: c.fileUpdatedAt,
    }));
  } catch (error) {
    console.error("Could not read the CVs:", error);
    return [];
  }
}

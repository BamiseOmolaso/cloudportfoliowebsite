import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { focusOf, isInFocus } from "@/content/focus";
import { getOverrides, layoutFor } from "@/lib/site-content";

/** Pages left out of the version being shown: gone from the menu, and their address leads on. */
export const hiddenPages = cache(async (): Promise<string[]> => {
  const o = await getOverrides();
  const focus = focusOf(o);
  if (focus === "both") return [];
  const hidden = [focus === "cloud" ? "/data" : "/cloud"];

  // The timeline alone does not need its own page: Home shows all of it then.
  const learning = layoutFor("learning", o).filter((s) => s.visible);
  if (!learning.some((s) => s.id !== "timeline")) hidden.push("/learning");

  try {
    const published = {
      where: { status: "published" },
      select: { slug: true },
    };
    const [projects, posts] = await Promise.all([
      db.project.findMany(published),
      db.blogPost.findMany(published),
    ]);
    if (!projects.some((p) => isInFocus(o, "project", p.slug)))
      hidden.push("/projects");
    if (!posts.some((p) => isInFocus(o, "post", p.slug))) hidden.push("/blog");
  } catch (error) {
    console.error("Could not check which pages are in focus:", error);
  }
  return hidden;
});

/** At the top of a page: send the visitor on if the page is not part of this version. */
export async function guardPage(path: string): Promise<void> {
  const hidden = await hiddenPages();
  if (!hidden.includes(path)) return;
  // Old links to the project list still lead to projects.
  redirect(path === "/projects" && !hidden.includes("/data") ? "/data" : "/");
}

/** The same for one project or post. */
export async function guardItem(
  kind: "project" | "post",
  slug: string,
): Promise<void> {
  if (!isInFocus(await getOverrides(), kind, slug)) redirect("/");
}

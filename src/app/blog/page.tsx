import BlogList from "@/components/BlogList";
import { focusOf } from "@/content/focus";
import { guardPage } from "@/lib/focus";
import { getOverrides } from "@/lib/site-content";

export const dynamic = "force-dynamic";

export default async function BlogPage() {
  await guardPage("/blog");
  // The lessons are all from running servers.
  return <BlogList lessons={focusOf(await getOverrides()) !== "data"} />;
}

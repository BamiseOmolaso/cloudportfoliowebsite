import Link from "next/link";
import MessagePage from "@/components/portfolio/MessagePage";
import { notFoundPage } from "@/content/portfolio";
import { withEdits } from "@/content/lists";
import { hiddenPages } from "@/lib/focus";
import { getOverrides } from "@/lib/site-content";

export const metadata = { title: "Page not found" };

/** Any address that does not exist, and projects and posts that are not published. */
export default async function NotFound() {
  const [o, hidden] = await Promise.all([getOverrides(), hiddenPages()]);
  const t = withEdits("notFoundPage", notFoundPage, o);
  return (
    <MessagePage label="404" title={t.title} body={t.body}>
      <Link className="btn primary" href="/">
        {t.home}
      </Link>
      <Link
        className="btn"
        href={hidden.includes("/projects") ? "/data" : "/projects"}
      >
        {t.projects}
      </Link>
      <Link className="btn" href="/contact">
        {t.contact}
      </Link>
    </MessagePage>
  );
}

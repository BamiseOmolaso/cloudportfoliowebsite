import { VIEWS, VIEW_COOKIE } from "@/content/focus";

export const dynamic = "force-dynamic";

/**
 * /for/devops and /for/data: links for a CV or an application. Each opens the site showing only
 * that side, until the browser is closed. /for/all goes back to the normal site.
 * The cookie holds one of two fixed words and nothing about the visitor.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ view: string }> },
) {
  const { view } = await params;
  if (!Object.hasOwn(VIEWS, view))
    return new Response("Not found", { status: 404 });
  const focus = VIEWS[view];
  const cookie = [
    `${VIEW_COOKIE}=${focus === "both" ? "" : focus}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    ...(focus === "both" ? ["Max-Age=0"] : []),
    ...(process.env.NODE_ENV === "production" ? ["Secure"] : []),
  ].join("; ");
  // A relative address: behind the proxy the server does not know its public name.
  return new Response(null, {
    status: 302,
    headers: {
      Location: "/",
      "Set-Cookie": cookie,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

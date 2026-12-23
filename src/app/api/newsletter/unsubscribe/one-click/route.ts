import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/client-ip";
import { getSiteUrl } from "@/lib/site-url";
import { unsubscribeByToken } from "@/lib/unsubscribe";

export const dynamic = "force-dynamic";

/**
 * The address in the List-Unsubscribe header. A mail app's own unsubscribe button sends a
 * POST here (RFC 8058).
 *
 * No rate limit on purpose: these requests come from mail companies' shared addresses, so
 * a per-address limit would refuse real people. The 64-character token cannot be guessed.
 */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  try {
    const result = await unsubscribeByToken(token, {
      ipAddress: getClientIp(request.headers),
      userAgent: request.headers.get("user-agent") || null,
      oneClick: true,
    });
    if (result === "not-found") {
      return NextResponse.json(
        { error: "Invalid or expired unsubscribe token" },
        { status: 404 },
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error processing one-click unsubscribe:", error);
    return NextResponse.json(
      { error: "Failed to process unsubscribe" },
      { status: 500 },
    );
  }
}

/**
 * Some mail apps open the address instead. Send them to the page with its button, and
 * change nothing here: mail scanners open links too.
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  // The public site address, not request.url, which can be the server's internal one.
  return NextResponse.redirect(
    `${getSiteUrl()}/unsubscribe?token=${encodeURIComponent(token)}`,
    303,
  );
}

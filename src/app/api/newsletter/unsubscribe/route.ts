import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getClientIp } from "@/lib/client-ip";
import { apiLimiter, withRateLimit } from "@/lib/rate-limit";
import { unsubscribeByToken } from "@/lib/unsubscribe";

export const GET = withRateLimit(
  apiLimiter,
  "newsletter-unsubscribe-read",
  async (request) => {
    try {
      const { searchParams } = new URL(request.url);
      const token = searchParams.get("token");

      if (!token) {
        return NextResponse.json(
          { error: "Token is required" },
          { status: 400 },
        );
      }

      const subscriber = await db.newsletterSubscriber.findFirst({
        where: {
          unsubscribeToken: token,
          OR: [
            { unsubscribeTokenExpiresAt: null },
            { unsubscribeTokenExpiresAt: { gt: new Date() } },
          ],
        },
        select: {
          id: true,
          email: true,
          name: true,
          isSubscribed: true,
        },
      });

      if (!subscriber) {
        return NextResponse.json(
          { error: "Invalid or expired unsubscribe token" },
          { status: 404 },
        );
      }

      return NextResponse.json({
        email: subscriber.email,
        name: subscriber.name,
        isSubscribed: subscriber.isSubscribed,
      });
    } catch (error) {
      console.error("Error fetching unsubscribe info:", error);
      return NextResponse.json(
        { error: "Failed to fetch unsubscribe information" },
        { status: 500 },
      );
    }
  },
);

export const POST = withRateLimit(
  apiLimiter,
  "newsletter-unsubscribe",
  async (request) => {
    let token: unknown;
    let reason: unknown;
    let feedback: unknown;
    try {
      ({ token, reason, feedback } = await request.json());
    } catch {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    if (typeof token !== "string" || !token) {
      return NextResponse.json({ error: "Token is required" }, { status: 400 });
    }

    try {
      const result = await unsubscribeByToken(token, {
        reason,
        feedback,
        ipAddress: getClientIp(request.headers),
        userAgent: request.headers.get("user-agent") || null,
      });

      if (result === "not-found") {
        return NextResponse.json(
          { error: "Invalid or expired unsubscribe token" },
          { status: 404 },
        );
      }

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error processing unsubscribe:", error);
      return NextResponse.json(
        { error: "Failed to process unsubscribe" },
        { status: 500 },
      );
    }
  },
);

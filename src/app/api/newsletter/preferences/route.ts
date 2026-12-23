import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiLimiter, withRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Exactly what the preferences page sends.
const updateSchema = z.object({
  token: z.string().min(1).max(200),
  // Empty or null clears the name. Angle brackets are refused: a name is shown in emails.
  name: z
    .string({ error: "That name is not valid." })
    .trim()
    .max(100, "Name is too long.")
    .regex(/^[^<>\0]*$/, "Names cannot contain < or >")
    .nullable()
    .optional(),
  preferences: z
    .object({
      frequency: z.enum(["daily", "weekly", "monthly"]),
      categories: z
        .array(
          z
            .string()
            .max(50)
            .regex(/^[^<>\0]*$/),
        )
        .max(20),
    })
    .optional(),
});

export const GET = withRateLimit(
  apiLimiter,
  "newsletter-preferences-read",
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
          preferencesToken: token,
          isSubscribed: true,
          isDeleted: false,
          OR: [
            { preferencesTokenExpiresAt: null },
            { preferencesTokenExpiresAt: { gt: new Date() } },
          ],
        },
        select: {
          email: true,
          name: true,
          preferences: true,
        },
      });

      if (!subscriber) {
        return NextResponse.json(
          { error: "Subscriber not found or token expired" },
          { status: 404 },
        );
      }

      return NextResponse.json(subscriber);
    } catch (error) {
      console.error("Error fetching preferences:", error);
      return NextResponse.json(
        { error: "Failed to fetch preferences" },
        { status: 500 },
      );
    }
  },
);

export const PUT = withRateLimit(
  apiLimiter,
  "newsletter-preferences",
  async (request) => {
    const parsed = updateSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      // Our own messages for the name; a plain one for anything else.
      const issue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error:
            issue?.path[0] === "name"
              ? issue.message
              : "Those preferences are not valid.",
        },
        { status: 400 },
      );
    }
    const { token, name, preferences } = parsed.data;

    try {
      const subscriber = await db.newsletterSubscriber.findFirst({
        where: {
          preferencesToken: token,
          isSubscribed: true,
          isDeleted: false,
          OR: [
            { preferencesTokenExpiresAt: null },
            { preferencesTokenExpiresAt: { gt: new Date() } },
          ],
        },
      });

      if (!subscriber) {
        return NextResponse.json(
          { error: "Subscriber not found or token expired" },
          { status: 404 },
        );
      }

      // One transaction: the change and its audit row are saved together or not at all.
      await db.$transaction([
        db.newsletterSubscriber.update({
          where: { id: subscriber.id },
          data: {
            ...(name !== undefined ? { name: name || null } : {}),
            ...(preferences ? { preferences } : {}),
            updatedAt: new Date(),
          },
        }),
        db.newsletterAuditLog.create({
          data: {
            subscriberId: subscriber.id,
            action: "preferences_updated",
            details: { name, preferences },
          },
        }),
      ]);

      return NextResponse.json({ success: true });
    } catch (error) {
      console.error("Error updating preferences:", error);
      return NextResponse.json(
        { error: "Failed to update preferences" },
        { status: 500 },
      );
    }
  },
);

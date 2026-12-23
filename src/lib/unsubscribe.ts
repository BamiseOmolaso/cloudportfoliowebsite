import { db } from "@/lib/db";

/**
 * Leaving the newsletter. Both ways in use this: the button on the /unsubscribe page and
 * the mail app's own unsubscribe button (one-click, RFC 8058).
 */

/**
 * The headers that give a mail app its unsubscribe button. The app sends a POST to the
 * address, so it must be the one-click API route and not the /unsubscribe page, which
 * would answer without doing anything.
 */
export const unsubscribeHeaders = (base: string, token: string) => ({
  "List-Unsubscribe": `<${base}/api/newsletter/unsubscribe/one-click?token=${encodeURIComponent(token)}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});

/** Column limit of `unsubscribe_reason`. */
const REASON_MAX = 50;
const FEEDBACK_MAX = 2000;

/**
 * Tidy an optional answer so it can never stop someone leaving: anything that is not text
 * is ignored, long text is cut (by character, not mid-emoji), and the zero character,
 * which Postgres cannot store, is removed.
 */
function tidy(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\0/g, "").trim();
  return Array.from(text).slice(0, max).join("") || null;
}

export async function unsubscribeByToken(
  token: string,
  details: {
    reason?: unknown;
    feedback?: unknown;
    ipAddress: string | null;
    userAgent: string | null;
    oneClick?: boolean;
  },
): Promise<"done" | "already" | "not-found"> {
  // Prisma ignores an undefined filter, which would match anybody.
  if (!token) return "not-found";

  const subscriber = await db.newsletterSubscriber.findFirst({
    where: {
      unsubscribeToken: token,
      OR: [
        { unsubscribeTokenExpiresAt: null },
        { unsubscribeTokenExpiresAt: { gt: new Date() } },
      ],
    },
    select: { id: true, isSubscribed: true },
  });
  if (!subscriber) return "not-found";
  // Keep the date and reason from the first time.
  if (!subscriber.isSubscribed) return "already";

  const reason = tidy(details.reason, REASON_MAX);
  const feedback = tidy(details.feedback, FEEDBACK_MAX);
  const now = new Date();

  // One transaction: the change and its audit row are saved together or not at all.
  return db.$transaction(async (tx) => {
    // Matching on isSubscribed means two requests at once record it only once.
    const { count } = await tx.newsletterSubscriber.updateMany({
      where: { id: subscriber.id, isSubscribed: true },
      data: {
        isSubscribed: false,
        unsubscribedAt: now,
        unsubscribeReason: reason,
        unsubscribeFeedback: feedback,
        updatedAt: now,
      },
    });
    if (count === 0) return "already";
    await tx.newsletterAuditLog.create({
      data: {
        subscriberId: subscriber.id,
        action: "unsubscribed",
        details: {
          reason,
          feedback,
          ...(details.oneClick ? { method: "one-click" } : {}),
        },
        ipAddress: details.ipAddress,
        userAgent: details.userAgent,
      },
    });
    return "done";
  });
}

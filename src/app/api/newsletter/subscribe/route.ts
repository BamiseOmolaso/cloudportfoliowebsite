// src/app/api/newsletter/subscribe/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendConfirmationEmail } from "@/lib/resend";
import { CONFIRM_COOLDOWN_MS, newConfirmation } from "@/lib/subscription";
import {
  withRateLimit,
  subscribeLimiter,
  perEmailLimiter,
} from "@/lib/rate-limit";
import {
  isIPBlacklisted,
  trackFailedAttempt,
  isCaptchaRequired,
  verifyCaptcha,
} from "@/lib/security";
import { getClientIp } from "@/lib/client-ip";

function sanitizeInput(input: string): string {
  return input.trim().replace(/[<>]/g, "");
}

function validateInputs(
  email: string,
  name: string,
): { isValid: boolean; error?: string } {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    return { isValid: false, error: "Please provide a valid email address." };
  }
  if (name && name.length > 100) {
    return { isValid: false, error: "Name is too long." };
  }
  return { isValid: true };
}

export const POST = withRateLimit(
  subscribeLimiter,
  "newsletter-subscribe",
  async (req: Request) => {
    const ip = getClientIp(req.headers) || "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    if (await isIPBlacklisted(ip)) {
      return NextResponse.json(
        { error: "Too many attempts. Please try again later." },
        { status: 429 },
      );
    }

    const body = await req.json();
    // One spelling per address: "Ada@X.com" and "ada@x.com" are the same inbox.
    const email = sanitizeInput(body.email || "").toLowerCase();
    const name = sanitizeInput(body.name || "");
    const location = sanitizeInput(body.location || "");

    const { isValid, error } = validateInputs(email, name);
    if (!isValid) {
      await trackFailedAttempt(ip, email, userAgent, "newsletter_subscribe");
      return NextResponse.json({ error }, { status: 400 });
    }

    // Optional: CAPTCHA check
    if (await isCaptchaRequired(ip, email)) {
      const captchaToken = body.captchaToken;
      if (!captchaToken) {
        await trackFailedAttempt(ip, email, userAgent, "newsletter_subscribe");
        return NextResponse.json(
          { error: "Captcha verification required.", requiresCaptcha: true },
          { status: 400 },
        );
      }
      const captchaValid = await verifyCaptcha(captchaToken, ip);
      if (!captchaValid) {
        await trackFailedAttempt(ip, email, userAgent, "newsletter_subscribe");
        return NextResponse.json(
          { error: "Captcha verification failed." },
          { status: 400 },
        );
      }
    }

    // The same address again and again, from any number of visitors: stop it here.
    const perEmail = await perEmailLimiter.check(`newsletter:${email}`);
    if (!perEmail.success) {
      return NextResponse.json(
        {
          error:
            "This address has been tried too many times. Please wait a while and try again.",
        },
        { status: 429 },
      );
    }

    // Already on the list and active: say so, and change nothing. No second welcome
    // email, no admin notification, and above all no new tokens: generating them would
    // silently break the unsubscribe and preferences links in the email this person
    // already received. (This does reveal that an address is subscribed, which is a fair price
    // for telling a real visitor they are already in. The limits above - 10 tries an hour
    // per visitor, 3 per address - slow anyone down who tries to use it to probe addresses.)
    const existing = await db.newsletterSubscriber.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: {
        email: true,
        isSubscribed: true,
        isDeleted: true,
        confirmationTokenHash: true,
        confirmationSentAt: true,
      },
    });
    if (existing?.isSubscribed && !existing.isDeleted) {
      return NextResponse.json({ success: true, alreadySubscribed: true });
    }

    // Waiting for a confirmation that was sent a moment ago: do not email again.
    if (
      existing &&
      !existing.isSubscribed &&
      existing.confirmationTokenHash &&
      existing.confirmationSentAt &&
      Date.now() - existing.confirmationSentAt.getTime() < CONFIRM_COOLDOWN_MS
    ) {
      return NextResponse.json({
        success: true,
        pendingConfirmation: true,
        alreadySent: true,
      });
    }

    // Double opt-in: this does NOT subscribe anyone. It records the request and emails the
    // address a link; only clicking that link (see /api/newsletter/confirm) subscribes them.
    // So nobody can add, or re-add, an address that is not theirs.
    const confirmation = newConfirmation();

    // An older row may be stored with capital letters: update that one, not a duplicate.
    const storedEmail = existing?.email ?? email;
    const subscriber = await db.newsletterSubscriber.upsert({
      where: { email: storedEmail },
      update: {
        // A blank name must not erase one we already have.
        ...(name ? { name } : {}),
        location,
        updatedAt: new Date(),
        isDeleted: false,
        deletedAt: null,
        deletedReason: null,
        confirmationTokenHash: confirmation.hash,
        confirmationExpiresAt: confirmation.expiresAt,
        confirmationSentAt: new Date(),
      },
      create: {
        email,
        name,
        location,
        isSubscribed: false,
        preferences: {
          frequency: "weekly",
          categories: [],
        },
        confirmationTokenHash: confirmation.hash,
        confirmationExpiresAt: confirmation.expiresAt,
        confirmationSentAt: new Date(),
      },
    });

    // Log audit event
    await db.newsletterAuditLog.create({
      data: {
        subscriberId: subscriber.id,
        action: "confirmation_requested",
        details: { email, name, location },
        ipAddress: ip,
        userAgent,
      },
    });

    // The confirmation email is the whole point now: if it cannot be sent, say so.
    try {
      await sendConfirmationEmail(
        subscriber.email,
        subscriber.name || "",
        confirmation.token,
      );
    } catch (emailError) {
      console.error("Error sending confirmation email:", emailError);
      // Nothing was sent, so lift the 5 minute cool-down: the next try must really email.
      // Matching on this link's hash leaves a newer request's cool-down alone.
      try {
        await db.newsletterSubscriber.updateMany({
          where: {
            id: subscriber.id,
            confirmationTokenHash: confirmation.hash,
          },
          data: { confirmationSentAt: null },
        });
      } catch (resetError) {
        console.error("Error clearing the confirmation send time:", resetError);
      }
      return NextResponse.json(
        {
          error:
            "We could not send the confirmation email. Please try again in a few minutes.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true, pendingConfirmation: true });
  },
);

import { NextResponse, NextRequest } from "next/server";
import { db } from "@/lib/db";
import { cookies } from "next/headers";
import * as jwt from "jsonwebtoken";
import { timingSafeEqual } from "crypto";
import { withRateLimit, accountLimiter, authLimiter } from "@/lib/rate-limit";
import { addSecurityHeaders, handleError } from "@/lib/api-security";
import { passedAccessGate } from "@/lib/access-gate";
import { requireAuth } from "@/lib/auth-middleware";
import { getClientIp } from "@/lib/client-ip";
import { sendSignInAlert } from "@/lib/resend";

/**
 * Compares without stopping at the first wrong letter, so the reply time gives nothing away.
 * The typed value is copied into a space as long as the real one, because timingSafeEqual
 * needs two equal lengths.
 */
function same(typed: string, real: string): boolean {
  const a = Buffer.from(typed);
  const b = Buffer.from(real);
  const padded = Buffer.alloc(b.length);
  a.copy(padded);
  return timingSafeEqual(padded, b) && a.length === b.length;
}

// Get JWT secret - must be set in environment variables
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_SECRET or AUTH_SECRET environment variable must be set and be at least 32 characters long. " +
        "This is required for secure authentication.",
    );
  }
  return secret;
}

export const POST = withRateLimit(
  authLimiter,
  "login",
  async (request: NextRequest) => {
    try {
      // First, so that only a request Cloudflare let through is counted or compared.
      if (!(await passedAccessGate())) {
        return NextResponse.json(
          { error: "Please sign in through the main website address." },
          { status: 403 },
        );
      }

      const body = await request.json();
      const { email, password } = body;

      if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !email ||
        !password
      ) {
        return NextResponse.json(
          { error: "Email and password are required" },
          { status: 400 },
        );
      }

      // Admin credentials must be set in environment variables
      const adminEmail = process.env.ADMIN_EMAIL;
      const adminPassword = process.env.ADMIN_PASSWORD;

      if (!adminEmail || !adminPassword) {
        return NextResponse.json(
          {
            error:
              "Admin authentication not configured. ADMIN_EMAIL and ADMIN_PASSWORD must be set.",
          },
          { status: 500 },
        );
      }

      const account = await accountLimiter.check("admin");
      if (!account.success) {
        console.error("Sign-in refused: too many tries for the admin account");
        return NextResponse.json(
          { error: "Too many tries. Please wait 15 minutes." },
          { status: 429 },
        );
      }

      // Verify credentials (always both, so the reply does not show which one was wrong)
      const emailOk = same(email, adminEmail);
      const passwordOk = same(password, adminPassword);
      if (!emailOk || !passwordOk) {
        return NextResponse.json(
          { error: "Invalid email or password" },
          { status: 401 },
        );
      }

      // Check or create profile in database
      let profile = await db.profile.findFirst({
        where: { email },
      });

      if (!profile) {
        profile = await db.profile.create({
          data: {
            email,
            role: "admin",
          },
        });
      } else if (profile.role !== "admin") {
        // Update to admin if not already
        profile = await db.profile.update({
          where: { id: profile.id },
          data: { role: "admin" },
        });
      }

      // Create JWT token
      const token = jwt.sign(
        { email: profile.email, role: profile.role, id: profile.id },
        getJwtSecret(),
        { expiresIn: "7d" },
      );

      // Set HTTP-only cookie
      const cookieStore = await cookies();
      cookieStore.set("auth-token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7, // 7 days
        path: "/",
      });

      // Not awaited: a slow email must not hold up the sign-in.
      void sendSignInAlert(getClientIp(request.headers));

      const response = NextResponse.json({
        success: true,
        user: {
          email: profile.email,
          role: profile.role,
        },
      });
      return addSecurityHeaders(response);
    } catch (error) {
      return handleError(error, "Failed to authenticate");
    }
  },
);

/** Tells the login page whether this browser is already signed in. */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.authenticated || !auth.user) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return addSecurityHeaders(
    NextResponse.json({
      authenticated: true,
      user: { email: auth.user.email, role: auth.user.role },
    }),
  );
}

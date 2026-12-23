import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  secureAdminRoute,
  handleError,
  mapPrismaError,
  sanitizeContent,
} from "@/lib/api-security";
import { newsletterUpdateSchema } from "@/lib/validation-schemas";
import { z } from "zod";
import type { NewsletterUpdateData } from "@/types/database";
import { getClientIp } from "@/lib/client-ip";
import { isStalled, settleSend } from "@/lib/newsletter-send";

export const dynamic = "force-dynamic";

async function getHandler(
  request: NextRequest,
  user: { id: string; email: string; role: string },
  id: string,
) {
  try {
    const newsletter = await db.newsletter.findUnique({
      where: { id },
      include: {
        newsletterSends: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!newsletter) {
      return NextResponse.json(
        { error: "Newsletter not found" },
        { status: 404 },
      );
    }

    const sentCount = newsletter.newsletterSends.filter(
      (s: (typeof newsletter.newsletterSends)[0]) => s.status === "sent",
    ).length;
    const totalCount = newsletter.newsletterSends.length;

    const transformed = {
      id: newsletter.id,
      subject: newsletter.subject,
      content: newsletter.content,
      status: newsletter.status,
      stalled: isStalled(newsletter),
      scheduled_for: newsletter.scheduledFor?.toISOString() || null,
      created_at: newsletter.createdAt.toISOString(),
      sent_at: newsletter.sentAt?.toISOString() || null,
      recipients_count: totalCount,
      sent_count: sentCount,
    };

    return NextResponse.json(transformed);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      const { message, status } = mapPrismaError(error);
      return NextResponse.json({ error: message }, { status });
    }
    return handleError(error, "Failed to fetch newsletter");
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return secureAdminRoute((req, user) => getHandler(req, user, id))(request);
}

async function putHandler(
  request: NextRequest,
  user: { id: string; email: string; role: string },
  id: string,
) {
  try {
    const body = await request.json();

    // Validate input
    const validated = newsletterUpdateSchema.parse(body);

    const existing = await db.newsletter.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Newsletter not found" },
        { status: 404 },
      );
    }

    if (existing.status === "sending") {
      if (!isStalled(existing)) {
        return NextResponse.json(
          {
            error:
              "This newsletter is being sent. Wait until it finishes to edit it.",
          },
          { status: 409 },
        );
      }
      // Settle it first: saving refreshes updatedAt, which would hide that it had stopped.
      await settleSend(id);
    }

    const updateData: NewsletterUpdateData = {
      updatedAt: new Date(),
    };

    if (validated.subject !== undefined) updateData.subject = validated.subject;
    if (validated.content !== undefined)
      updateData.content = sanitizeContent(validated.content);
    if (validated.status !== undefined) updateData.status = validated.status;
    if (validated.scheduled_for !== undefined) {
      updateData.scheduledFor = validated.scheduled_for
        ? new Date(validated.scheduled_for)
        : null;
    }

    const newsletter = await db.newsletter.update({
      where: { id },
      data: updateData,
    });

    // Log audit event
    console.log("AUDIT:", {
      userId: user.id,
      userEmail: user.email,
      action: "newsletter_updated",
      resourceType: "Newsletter",
      resourceId: newsletter.id,
      details: { subject: newsletter.subject },
      ipAddress: getClientIp(request.headers),
      userAgent: request.headers.get("user-agent") || null,
      timestamp: new Date().toISOString(),
    });

    const transformed = {
      id: newsletter.id,
      subject: newsletter.subject,
      content: newsletter.content,
      status: newsletter.status,
      scheduled_for: newsletter.scheduledFor?.toISOString() || null,
      created_at: newsletter.createdAt.toISOString(),
      sent_at: newsletter.sentAt?.toISOString() || null,
    };

    return NextResponse.json(transformed);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.errors },
        { status: 400 },
      );
    }
    if (error && typeof error === "object" && "code" in error) {
      const { message, status } = mapPrismaError(error);
      return NextResponse.json({ error: message }, { status });
    }
    return handleError(error, "Failed to update newsletter");
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return secureAdminRoute((req, user) => putHandler(req, user, id))(request);
}

/** Delete a newsletter that has not been sent. Sent ones are kept as a record. */
async function deleteHandler(id: string) {
  try {
    const newsletter = await db.newsletter.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!newsletter) {
      return NextResponse.json(
        { error: "Newsletter not found" },
        { status: 404 },
      );
    }
    if (newsletter.status === "sent" || newsletter.status === "sending") {
      return NextResponse.json(
        {
          error:
            "A newsletter that is sending or has been sent cannot be deleted",
        },
        { status: 409 },
      );
    }
    await db.newsletter.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to delete newsletter");
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return secureAdminRoute(() => deleteHandler(id))(request);
}

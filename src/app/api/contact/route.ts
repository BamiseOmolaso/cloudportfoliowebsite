import { NextResponse } from "next/server";
import { Resend } from "resend";
import {
  withRateLimit,
  contactFormLimiter,
  perEmailLimiter,
} from "@/lib/rate-limit";
import {
  sanitizeEmail,
  sanitizeSubject,
  sanitizeText,
} from "@/lib/sanitize-text";
import { sanitizeHtmlServer } from "@/lib/sanitize-server";
import { db } from "@/lib/db";
import { captchaGate, verifyCaptcha } from "@/lib/security";
import { getClientIp } from "@/lib/client-ip";

export const dynamic = "force-dynamic";

export const POST = withRateLimit(
  contactFormLimiter,
  "contact-form",
  async (request: Request) => {
    try {
      const { name, email, subject, message, website, captchaToken } =
        await request.json();

      // A hidden field no person sees or fills. A bot that fills every field gives itself
      // away: answer as if it worked, and do nothing.
      if (typeof website === "string" && website.trim() !== "") {
        return NextResponse.json({ message: "Message sent successfully" });
      }

      // Sanitize inputs
      const sanitizedEmail = sanitizeEmail(email);
      const sanitizedSubject = sanitizeSubject(subject);
      const sanitizedMessage = sanitizeText(message);
      const sanitizedName = sanitizeText(name);

      // Validate required fields
      if (!sanitizedName || !sanitizedEmail || !sanitizedMessage) {
        return NextResponse.json(
          { error: "Name, email, and message are required" },
          { status: 400 },
        );
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(sanitizedEmail)) {
        return NextResponse.json(
          { error: "Invalid email format" },
          { status: 400 },
        );
      }

      // "I am not a robot": always required here, since the form has no other proof.
      const gate = captchaGate();
      if (gate === "unavailable") {
        console.error("RECAPTCHA_SECRET_KEY is not set: contact form refused");
        return NextResponse.json(
          { error: "The contact form is temporarily unavailable." },
          { status: 503 },
        );
      }
      if (gate === "verify") {
        if (typeof captchaToken !== "string" || captchaToken === "") {
          return NextResponse.json(
            {
              error: "Please tick \"I'm not a robot\" before sending.",
              requiresCaptcha: true,
            },
            { status: 400 },
          );
        }
        const human = await verifyCaptcha(
          captchaToken,
          getClientIp(request.headers) ?? undefined,
        );
        if (!human) {
          return NextResponse.json(
            {
              error: "The check did not pass. Please try again.",
              requiresCaptcha: true,
            },
            { status: 400 },
          );
        }
      }

      // The same address again and again, from any number of visitors.
      const perEmail = await perEmailLimiter.check(
        `contact:${sanitizedEmail.toLowerCase()}`,
      );
      if (!perEmail.success) {
        return NextResponse.json(
          {
            error:
              "You have sent several messages from this address already. Please wait a while before sending another.",
          },
          { status: 429 },
        );
      }

      // The identical message from the same address in the last day is a repeat (a double
      // click, a refresh, or a bot): say so, and do not save or email it a second time.
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const recentFromSender = await db.contactMessage.findMany({
        where: {
          email: { equals: sanitizedEmail, mode: "insensitive" },
          createdAt: { gte: oneDayAgo },
        },
        select: { id: true, message: true, notifiedAt: true },
        take: 20,
      });
      const sameMessage = recentFromSender.filter(
        (m) => m.message === sanitizedMessage,
      );
      if (sameMessage.some((m) => m.notifiedAt)) {
        return NextResponse.json({
          message: "We already have this message. I will reply soon.",
          duplicate: true,
        });
      }

      // Save to database using Prisma. If this message was saved earlier but its email to the
      // owner never went out, keep that copy and only try the email again.
      let messageId = sameMessage[0]?.id;
      try {
        if (!messageId) {
          const saved = await db.contactMessage.create({
            data: {
              name: sanitizedName,
              email: sanitizedEmail,
              subject: sanitizedSubject || null,
              message: sanitizedMessage,
              read: false,
              replied: false,
            },
          });
          messageId = saved.id;
        }
      } catch (dbError) {
        console.error("Database error:", dbError);
        return NextResponse.json(
          { error: "Failed to save message" },
          { status: 500 },
        );
      }

      // Initialize Resend client
      const resend = new Resend(process.env.RESEND_API_KEY);

      // Generate a personalized response
      const responseMessage = generatePersonalizedResponse(
        sanitizedName,
        sanitizedSubject || "",
        sanitizedMessage,
      );

      // Send email notification to admin. This one is required — if the
      // operator doesn't get notified, the submission is effectively lost
      // (it's in the DB but won't be seen). Surface failure to the user as a
      // 500 instead of pretending the message went through. The DB row stays
      // so the operator can still recover it from the admin UI.
      const contactEmail = process.env.CONTACT_EMAIL;
      if (!contactEmail) {
        console.error("CONTACT_EMAIL environment variable is not set");
        return NextResponse.json(
          { error: "Contact form is misconfigured. Please try again later." },
          { status: 500 },
        );
      }

      try {
        // Resend returns an error instead of throwing it, so it has to be checked.
        const { error } = await resend.emails.send({
          from: `Bamise Omolaso <${process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev"}>`,
          to: contactEmail,
          subject: `New Contact Form Submission: ${sanitizedSubject || "No Subject"}`,
          html: sanitizeHtmlServer(`
          <h2>New Contact Form Submission</h2>
          <p><strong>From:</strong> ${sanitizedName} (${sanitizedEmail})</p>
          <p><strong>Subject:</strong> ${sanitizedSubject || "No Subject"}</p>
          <p><strong>Message:</strong></p>
          <p>${sanitizedMessage.replace(/\n/g, "<br>")}</p>
        `),
        });
        if (error) throw new Error(error.message);
      } catch (err: unknown) {
        console.error(
          "Admin notification email failed:",
          err instanceof Error ? err.message : err,
        );
        // Do not echo the underlying error to the client (info disclosure).
        return NextResponse.json(
          {
            error:
              "We received your message but had trouble notifying the recipient. Please try again in a few minutes.",
          },
          { status: 500 },
        );
      }

      // The owner has been emailed. If only this record fails, the visitor's message still got
      // through; at worst, sending it again emails the owner twice.
      try {
        await db.contactMessage.update({
          where: { id: messageId },
          data: { notifiedAt: new Date() },
        });
      } catch (err: unknown) {
        console.error(
          "Could not record the admin notification (non-fatal):",
          err instanceof Error ? err.message : err,
        );
      }

      // Auto-reply to the sender, but only to their first message of the day: the form must
      // not become a way to make this site send repeated email to someone else's address.
      // This is best-effort — if it fails (e.g. the
      // sender's mail server rejects), the operator still got the submission.
      // Log loudly but return success to the user.
      try {
        if (recentFromSender.some((m) => m.notifiedAt)) {
          return NextResponse.json({ message: "Message sent successfully" });
        }
        const { error } = await resend.emails.send({
          from: `Bamise Omolaso <${process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev"}>`,
          to: sanitizedEmail,
          subject: `Re: ${sanitizedSubject || "Your Message"}`,
          html: sanitizeHtmlServer(responseMessage),
        });
        if (error) throw new Error(error.message);
      } catch (err: unknown) {
        console.error(
          "Auto-reply email failed (non-fatal):",
          err instanceof Error ? err.message : err,
        );
      }

      return NextResponse.json({ message: "Message sent successfully" });
    } catch (err: unknown) {
      console.error(
        "Contact form error:",
        err instanceof Error ? err.message : err,
      );
      // The reason stays in the log; the visitor gets a plain message.
      return NextResponse.json(
        { error: "Failed to process request" },
        { status: 500 },
      );
    }
  },
);

function generatePersonalizedResponse(
  name: string,
  subject: string,
  message: string,
): string {
  const firstName = name.split(" ")[0];
  const lowerSubject = subject.toLowerCase();
  const lowerMessage = message.toLowerCase();

  let responseContent = "";

  if (
    lowerSubject.includes("job") ||
    lowerSubject.includes("opportunity") ||
    lowerSubject.includes("collaboration") ||
    lowerSubject.includes("work together") ||
    lowerMessage.includes("job") ||
    lowerMessage.includes("opportunity") ||
    lowerMessage.includes("collaboration") ||
    lowerMessage.includes("work together")
  ) {
    responseContent = `
      <p>Thank you for your interest in working together! I'm always excited to explore new opportunities and collaborations.</p>
      <p>I've received your message and will review it carefully. I'll get back to you with more specific information about how we might work together.</p>
      <p>In the meantime, feel free to check out my portfolio to see more of my work.</p>
    `;
  } else if (
    lowerSubject.includes("project") ||
    lowerMessage.includes("project")
  ) {
    responseContent = `
      <p>Thank you for your interest in my projects! I appreciate you taking the time to reach out.</p>
      <p>I've received your message and will review it carefully. I'll get back to you with more specific information about the project you mentioned.</p>
      <p>If you have any specific requirements or questions in the meantime, feel free to send a follow-up email.</p>
    `;
  } else if (
    lowerSubject.includes("question") ||
    lowerSubject.includes("help") ||
    lowerMessage.includes("question") ||
    lowerMessage.includes("help")
  ) {
    responseContent = `
      <p>Thank you for your question! I appreciate you taking the time to reach out.</p>
      <p>I've received your message and will review it carefully. I'll get back to you with a detailed response as soon as possible.</p>
      <p>If you have any additional questions in the meantime, feel free to send a follow-up email.</p>
    `;
  } else {
    responseContent = `
      <p>Thank you for reaching out! I appreciate you taking the time to contact me.</p>
      <p>I've received your message and will review it carefully. I'll get back to you with a more detailed response as soon as possible.</p>
      <p>If you have any additional information to share in the meantime, feel free to send a follow-up email.</p>
    `;
  }

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
      <h2 style="color: #4f46e5;">Thank you for your message, ${firstName}!</h2>
      ${responseContent}
      <p>Best regards,<br>Bamise Omolaso</p>
      <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666;">
        <p>This is an automated response to your contact form submission. I'll respond more personally soon.</p>
      </div>
    </div>
  `;
}

import { describe, it, expect, beforeEach, jest } from "@jest/globals";
import { NextRequest } from "next/server";

type AsyncMock<
  Args extends any[] = any[],
  Return = unknown,
> = jest.MockedFunction<(...args: Args) => Promise<Return>>;
type SyncMock<
  Args extends any[] = any[],
  Return = unknown,
> = jest.MockedFunction<(...args: Args) => Return>;

const mockCreate: AsyncMock = jest.fn();
const mockSend: AsyncMock = jest.fn();
const mockFindMany: AsyncMock = jest.fn();
const mockUpdate: AsyncMock = jest.fn();
const mockGate: jest.MockedFunction<() => string> = jest.fn(() => "skip");
const mockVerifyCaptcha: AsyncMock = jest.fn();
const mockEmailLimit: AsyncMock = jest.fn();
const mockLimiterCheck: AsyncMock<
  [string],
  { success: boolean; remaining: number; resetTime: number }
> = jest.fn();
const mockWithRateLimit: SyncMock<
  [unknown, string, (req: NextRequest) => Promise<Response>],
  (req: NextRequest) => Promise<Response>
> = jest.fn((_, __, handler) => handler);

// Mock dependencies BEFORE importing the route
jest.mock("@/lib/db", () => ({
  db: {
    contactMessage: {
      create: mockCreate,
      findMany: mockFindMany,
      update: mockUpdate,
    },
  },
}));

jest.mock("resend", () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: {
      send: mockSend,
    },
  })),
}));

jest.mock("@/lib/security", () => ({
  captchaGate: () => mockGate(),
  verifyCaptcha: (...a: unknown[]) => mockVerifyCaptcha(...a),
}));

jest.mock("@/lib/rate-limit", () => ({
  withRateLimit: mockWithRateLimit,
  perEmailLimiter: { check: mockEmailLimit },
  contactFormLimiter: {
    check: mockLimiterCheck,
    config: { maxRequests: 5, windowMs: 3600000 },
  },
}));

type ContactRouteModule = typeof import("@/app/api/contact/route");
let POST: ContactRouteModule["POST"];

beforeAll(async () => {
  ({ POST } = await import("@/app/api/contact/route"));
});

const createRequest = (body: Record<string, unknown>) =>
  new NextRequest("http://localhost:3000/api/contact", {
    method: "POST",
    headers: new Headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });

beforeEach(() => {
  jest.clearAllMocks();

  // Set environment variables
  process.env.RESEND_API_KEY = "test-resend-key";
  process.env.CONTACT_EMAIL = "admin@example.com";
  process.env.RESEND_FROM_EMAIL = "noreply@example.com";

  // Reset mocks
  mockCreate.mockClear();
  mockSend.mockClear();
  mockLimiterCheck.mockResolvedValue({
    success: true,
    remaining: 5,
    resetTime: Date.now() + 3600000,
  });
  mockWithRateLimit.mockImplementation((_, __, handler) => handler);
  mockGate.mockReturnValue("skip");
  mockVerifyCaptcha.mockResolvedValue(true);
  // Default: nothing sent from this address in the last day, and it has not been tried too often
  mockFindMany.mockResolvedValue([]);
  mockUpdate.mockResolvedValue({});
  mockEmailLimit.mockResolvedValue({ success: true, remaining: 2, resetTime: Date.now() + 3600000 });
});

describe("POST /api/contact", () => {
  it("should return 400 if name is missing", async () => {
    const request = createRequest({
      email: "test@example.com",
      message: "Test message",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe("Name, email, and message are required");
  });

  it("should return 400 if email is missing", async () => {
    const request = createRequest({
      name: "Test User",
      message: "Test message",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe("Name, email, and message are required");
  });

  it("should return 400 if message is missing", async () => {
    const request = createRequest({
      name: "Test User",
      email: "test@example.com",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe("Name, email, and message are required");
  });

  it("should return 400 if email format is invalid", async () => {
    const request = createRequest({
      name: "Test User",
      email: "invalid-email",
      message: "Test message",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe("Invalid email format");
  });

  it("should successfully create contact message with valid data", async () => {
    mockCreate.mockResolvedValue({
      id: "123",
      name: "Test User",
      email: "test@example.com",
      subject: "Test Subject",
      message: "Test message",
    });

    mockSend.mockResolvedValue({ id: "email-id" });

    const request = createRequest({
      name: "Test User",
      email: "test@example.com",
      subject: "Test Subject",
      message: "Test message",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.message).toBe("Message sent successfully");
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        name: "Test User",
        email: "test@example.com",
        subject: "Test Subject",
        message: "Test message",
        read: false,
        replied: false,
      },
    });
  });

  it("should sanitize inputs before saving", async () => {
    mockCreate.mockResolvedValue({ id: "123" });
    mockSend.mockResolvedValue({ id: "email-id" });

    const request = createRequest({
      name: "  Test User  ",
      email: "  TEST@EXAMPLE.COM  ",
      message: "  Test message  ",
    });

    await POST(request);

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: "Test User",
        email: "test@example.com",
        message: "Test message",
      }),
    });
  });

  it("should handle database errors gracefully", async () => {
    mockCreate.mockRejectedValue(new Error("Database error"));

    const request = createRequest({
      name: "Test User",
      email: "test@example.com",
      message: "Test message",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toBe("Failed to save message");
  });

  it("should still return 200 if the auto-reply fails (admin notification is the critical one)", async () => {
    mockCreate.mockResolvedValue({ id: "123" });
    // Admin notification succeeds, auto-reply to user fails — best-effort
    mockSend
      .mockResolvedValueOnce({ id: "email-1" })
      .mockRejectedValueOnce(new Error("Auto-reply send failed"));

    const request = createRequest({
      name: "Test User",
      email: "test@example.com",
      message: "Test message",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.message).toBe("Message sent successfully");
    expect(mockSend).toHaveBeenCalledTimes(2);
  });

  it("should return 500 when the admin notification email fails (operator must know)", async () => {
    mockCreate.mockResolvedValue({ id: "123" });
    // Admin notification fails — the operator wouldn't see the message
    mockSend.mockRejectedValueOnce(new Error("Resend rejected sender domain"));

    const request = createRequest({
      name: "Test User",
      email: "test@example.com",
      message: "Test message",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toMatch(/notifying the recipient/i);
    // The auto-reply send should not be attempted — we fail fast on admin failure
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  it("should return 500 when CONTACT_EMAIL env var is missing (misconfiguration)", async () => {
    delete process.env.CONTACT_EMAIL;
    mockCreate.mockResolvedValue({ id: "123" });

    const request = createRequest({
      name: "Test User",
      email: "test@example.com",
      message: "Test message",
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toMatch(/misconfigured/i);
    // No email send should be attempted when CONTACT_EMAIL is missing
    expect(mockSend).not.toHaveBeenCalled();

    // Restore env var for other tests
    process.env.CONTACT_EMAIL = "admin@example.com";
  });

  describe("CAPTCHA", () => {
    const valid = {
      name: "Ada",
      email: "ada@example.com",
      subject: "Hello",
      message: "I would like to talk about a project.",
    };

    it("refuses a message sent without the tick when the check is on", async () => {
      mockGate.mockReturnValue("verify");
      const res = await POST(createRequest(valid));
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.requiresCaptcha).toBe(true);
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockVerifyCaptcha).not.toHaveBeenCalled();
    });

    it("refuses a token that Google does not accept", async () => {
      mockGate.mockReturnValue("verify");
      mockVerifyCaptcha.mockResolvedValue(false);
      const res = await POST(createRequest({ ...valid, captchaToken: "bad" }));
      expect(res.status).toBe(400);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it("accepts a good token", async () => {
      mockGate.mockReturnValue("verify");
      mockCreate.mockResolvedValue({ id: "m1" });
      mockSend.mockResolvedValue({ id: "e1" });
      const res = await POST(createRequest({ ...valid, captchaToken: "good" }));
      expect(res.status).toBe(200);
      expect(mockVerifyCaptcha).toHaveBeenCalledWith("good", undefined);
      expect(mockCreate).toHaveBeenCalled();
    });

    it("refuses everything, rather than run unprotected, when the secret is missing in production", async () => {
      mockGate.mockReturnValue("unavailable");
      const res = await POST(createRequest(valid));
      expect(res.status).toBe(503);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it("skips the check in local development without a secret", async () => {
      mockGate.mockReturnValue("skip");
      mockCreate.mockResolvedValue({ id: "m1" });
      mockSend.mockResolvedValue({ id: "e1" });
      expect((await POST(createRequest(valid))).status).toBe(200);
      expect(mockVerifyCaptcha).not.toHaveBeenCalled();
    });
  });

  describe("repeat and abusive submissions", () => {
    const valid = {
      name: "Ada",
      email: "ada@example.com",
      subject: "Hello",
      message: "I would like to talk about a project.",
    };

    it("does not save or email an identical message sent again within a day", async () => {
      mockFindMany.mockResolvedValue([
        { id: "m0", message: valid.message, notifiedAt: new Date() },
      ]);
      const res = await POST(createRequest(valid));
      const data = await res.json();
      expect(res.status).toBe(200);
      expect(data.duplicate).toBe(true);
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockSend).not.toHaveBeenCalled();
    });

    it("accepts a different message from the same address, but sends no second auto-reply", async () => {
      mockFindMany.mockResolvedValue([
        {
          id: "m0",
          message: "An earlier, different message.",
          notifiedAt: new Date(),
        },
      ]);
      mockCreate.mockResolvedValue({ id: "m1" });
      mockSend.mockResolvedValue({ id: "e1" });
      const res = await POST(createRequest(valid));
      expect(res.status).toBe(200);
      expect(mockCreate).toHaveBeenCalledTimes(1);
      // Only the notification to the owner: no auto-reply to the sender.
      expect(mockSend).toHaveBeenCalledTimes(1);
      expect((mockSend.mock.calls[0][0] as { to: string }).to).toBe("admin@example.com");
    });

    it("stops an address that has written too often, from any number of visitors", async () => {
      mockEmailLimit.mockResolvedValue({ success: false, remaining: 0, resetTime: Date.now() + 1000 });
      const res = await POST(createRequest(valid));
      expect(res.status).toBe(429);
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it("quietly drops a submission that filled the hidden field", async () => {
      const res = await POST(createRequest({ ...valid, website: "http://spam.example" }));
      expect(res.status).toBe(200);
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockSend).not.toHaveBeenCalled();
    });

    it("does not reveal the reason for an unexpected failure", async () => {
      mockFindMany.mockRejectedValue(new Error("password=secret at db host 10.0.0.5"));
      const res = await POST(createRequest(valid));
      expect(res.status).toBe(500);
      expect(JSON.stringify(await res.json())).not.toContain("secret");
    });
  });

  describe("when the email to the owner does not go out", () => {
    const valid = {
      name: "Ada",
      email: "ada@example.com",
      subject: "Hello",
      message: "I would like to talk about a project.",
    };
    const savedButNotEmailed = {
      id: "m0",
      name: valid.name,
      subject: valid.subject,
      message: valid.message,
      notifiedAt: null,
    };

    it("notices an error that Resend returns instead of throwing", async () => {
      mockCreate.mockResolvedValue({ id: "m1" });
      mockSend.mockResolvedValue({
        data: null,
        error: { name: "application_error", message: "Service unavailable" },
      });
      const res = await POST(createRequest(valid));
      expect(res.status).toBe(500);
      expect(mockSend).toHaveBeenCalledTimes(1); // no auto-reply either
      expect(mockUpdate).not.toHaveBeenCalled(); // still marked as not emailed
    });

    it("records when the owner was emailed", async () => {
      mockCreate.mockResolvedValue({ id: "m1" });
      mockSend.mockResolvedValue({ data: { id: "e1" }, error: null });
      expect((await POST(createRequest(valid))).status).toBe(200);
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: "m1" },
        data: { notifiedAt: expect.any(Date) },
      });
    });

    it("emails the owner when the visitor tries again, without saving a second copy", async () => {
      mockFindMany.mockResolvedValue([savedButNotEmailed]);
      mockSend.mockResolvedValue({ data: { id: "e1" }, error: null });
      const res = await POST(createRequest(valid));
      expect(res.status).toBe(200);
      expect(mockCreate).not.toHaveBeenCalled();
      // The owner's email, then the auto-reply the visitor never got the first time.
      expect(
        mockSend.mock.calls.map((c) => (c[0] as { to: string }).to),
      ).toEqual(["admin@example.com", "ada@example.com"]);
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: "m0" },
        data: { notifiedAt: expect.any(Date) },
      });
    });

    it("still tells the visitor when the second try fails too", async () => {
      mockFindMany.mockResolvedValue([savedButNotEmailed]);
      mockSend.mockRejectedValue(new Error("Still down"));
      const res = await POST(createRequest(valid));
      expect(res.status).toBe(500);
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it("does not fail the visitor if only the record of the email cannot be saved", async () => {
      mockCreate.mockResolvedValue({ id: "m1" });
      mockSend.mockResolvedValue({ data: { id: "e1" }, error: null });
      mockUpdate.mockRejectedValue(new Error("Database error"));
      expect((await POST(createRequest(valid))).status).toBe(200);
    });
  });
});

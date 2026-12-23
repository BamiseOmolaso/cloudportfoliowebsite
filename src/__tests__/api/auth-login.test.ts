import {
  describe,
  it,
  expect,
  beforeEach,
  beforeAll,
  jest,
} from "@jest/globals";
import { NextRequest } from "next/server";

type AsyncMock<
  Args extends any[] = any[],
  Return = unknown,
> = jest.MockedFunction<(...args: Args) => Promise<Return>>;
type SyncMock<
  Args extends any[] = any[],
  Return = unknown,
> = jest.MockedFunction<(...args: Args) => Return>;

const mockFindFirst: AsyncMock = jest.fn();
const mockCreate: AsyncMock = jest.fn();
const mockUpdate: AsyncMock = jest.fn();
const mockGate: AsyncMock = jest.fn();
const mockAlert: AsyncMock = jest.fn();
const mockAccountCheck: AsyncMock = jest.fn();
const mockSet: SyncMock = jest.fn();
const mockGet: SyncMock = jest.fn();
const mockCookies: SyncMock = jest.fn();
const mockWithRateLimit: SyncMock<
  [unknown, string, (req: NextRequest) => Promise<Response>],
  (req: NextRequest) => Promise<Response>
> = jest.fn(
  (
    _limiter: unknown,
    _identifier: string,
    handler: (req: NextRequest) => Promise<Response>,
  ) => handler,
);

jest.mock("@/lib/db", () => ({
  db: {
    profile: {
      findFirst: mockFindFirst,
      create: mockCreate,
      update: mockUpdate,
    },
  },
}));

jest.mock("next/headers", () => ({
  cookies: mockCookies,
}));

jest.mock("@/lib/rate-limit", () => ({
  withRateLimit: mockWithRateLimit,
  authLimiter: {},
  accountLimiter: { check: mockAccountCheck },
}));
jest.mock("@/lib/access-gate", () => ({ passedAccessGate: mockGate }));
jest.mock("@/lib/resend", () => ({ sendSignInAlert: mockAlert }));

type PostHandler = (req: NextRequest) => Promise<Response>;
let POST: PostHandler;

beforeAll(async () => {
  const routeModule = await import("@/app/api/auth/login/route");
  POST = routeModule.POST as unknown as PostHandler;
});

beforeEach(() => {
  jest.clearAllMocks();

  mockCookies.mockReturnValue({
    set: mockSet,
    get: mockGet,
  });

  mockGate.mockResolvedValue(true);
  mockAlert.mockResolvedValue(undefined);
  mockAccountCheck.mockResolvedValue({ success: true });

  // Set environment variables
  process.env.JWT_SECRET = "test-jwt-secret-key-minimum-32-characters-long";
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.ADMIN_PASSWORD = "admin123";
});

describe("POST /api/auth/login", () => {
  it("should return 400 if email is missing", async () => {
    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        password: "admin123",
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe("Email and password are required");
  });

  it("should return 400 if password is missing", async () => {
    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@example.com",
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe("Email and password are required");
  });

  it("should return 500 if admin credentials are not configured", async () => {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@example.com",
        password: "admin123",
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toContain("Admin authentication not configured");
  });

  it("should return 401 for invalid credentials", async () => {
    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "wrong@example.com",
        password: "wrongpassword",
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error).toBe("Invalid email or password");
  });

  it("should successfully login with valid credentials and create profile", async () => {
    mockFindFirst.mockResolvedValue(null);
    mockCreate.mockResolvedValue({
      id: "profile-123",
      email: "admin@example.com",
      role: "admin",
    });

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@example.com",
        password: "admin123",
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.user.email).toBe("admin@example.com");
    expect(data.user.role).toBe("admin");
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        email: "admin@example.com",
        role: "admin",
      },
    });
    expect(mockSet).toHaveBeenCalledWith(
      "auth-token",
      expect.any(String),
      expect.objectContaining({
        httpOnly: true,
        secure: false,
        sameSite: "lax",
      }),
    );
  });

  it("should successfully login with existing profile", async () => {
    mockFindFirst.mockResolvedValue({
      id: "profile-123",
      email: "admin@example.com",
      role: "admin",
    });

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@example.com",
        password: "admin123",
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("should update profile role to admin if not already admin", async () => {
    mockFindFirst.mockResolvedValue({
      id: "profile-123",
      email: "admin@example.com",
      role: "user",
    });
    mockUpdate.mockResolvedValue({
      id: "profile-123",
      email: "admin@example.com",
      role: "admin",
    });

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@example.com",
        password: "admin123",
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.user.role).toBe("admin");
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "profile-123" },
      data: { role: "admin" },
    });
  });

  it("should return 500 if JWT_SECRET is not set", async () => {
    delete process.env.JWT_SECRET;
    delete process.env.AUTH_SECRET;

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@example.com",
        password: "admin123",
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error).toContain("Failed to authenticate");
  });

  const signIn = (body: unknown) =>
    POST(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
  const right = { email: "admin@example.com", password: "admin123" };

  it("refuses the right password when the request did not come through Cloudflare Access", async () => {
    mockGate.mockResolvedValue(false);
    expect((await signIn(right)).status).toBe(403);
    expect(mockSet).not.toHaveBeenCalled();
    expect(mockAccountCheck).not.toHaveBeenCalled();
  });

  it("refuses the right password after too many tries for the account", async () => {
    mockAccountCheck.mockResolvedValue({ success: false });
    expect((await signIn(right)).status).toBe(429);
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("gives the same answer for a wrong email and a wrong password, and sends no alert", async () => {
    const a = await signIn({ ...right, email: "x@example.com" });
    const b = await signIn({ ...right, password: "nope" });
    expect([a.status, await a.json()]).toEqual([b.status, await b.json()]);
    expect(mockAlert).not.toHaveBeenCalled();
  });

  it.each(["admin12", "admin1234", "admin123\0", "Admin123", "é"])(
    "refuses a password that is only close to the right one: %j",
    async (password) => {
      expect((await signIn({ ...right, password })).status).toBe(401);
    },
  );

  it("refuses values that are not text", async () => {
    expect(
      (await signIn({ email: { a: 1 }, password: ["admin123"] })).status,
    ).toBe(400);
  });

  it("tells the owner about a successful sign-in", async () => {
    mockFindFirst.mockResolvedValue({
      id: "p",
      email: right.email,
      role: "admin",
    });
    expect((await signIn(right)).status).toBe(200);
    expect(mockAlert).toHaveBeenCalledTimes(1);
  });
});

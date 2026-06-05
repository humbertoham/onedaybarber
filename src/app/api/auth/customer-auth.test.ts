import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consumeRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "203.0.113.77"),
  hash: vi.fn(),
  compareHash: vi.fn(),
  signToken: vi.fn(),
  requireAuth: vi.fn(),
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
    adminAuditLog: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/rate-limit", () => ({
  consumeRateLimit: mocks.consumeRateLimit,
  getClientIp: mocks.getClientIp,
}));

vi.mock("@/lib/hash", () => ({
  hash: mocks.hash,
  compareHash: mocks.compareHash,
}));

vi.mock("@/lib/jwt", () => ({
  signToken: mocks.signToken,
}));

vi.mock("@/lib/auth", () => ({
  requireAuth: mocks.requireAuth,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mocks.prisma,
}));

import { POST as loginPost } from "./login/route";
import { GET as meGet } from "./me/route";
import { POST as registerPost } from "./register/route";

function registerRequest(body: Record<string, unknown>) {
  return new Request("https://example.test/api/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function loginRequest(body: Record<string, unknown>) {
  return new Request("https://example.test/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function validRegisterBody(overrides: Record<string, unknown> = {}) {
  return {
    name: "Cliente Uno",
    phone: "6141234567",
    email: "cliente@example.test",
    password: "Cliente1234",
    confirmPassword: "Cliente1234",
    acceptedTerms: true,
    ...overrides,
  };
}

describe("customer auth routes", () => {
  beforeEach(() => {
    mocks.consumeRateLimit.mockResolvedValue({
      limited: false,
      remaining: 4,
      retryAfter: 0,
    });
    mocks.hash.mockResolvedValue("hashed_password");
    mocks.compareHash.mockResolvedValue(true);
    mocks.signToken.mockReturnValue("signed.jwt");
    mocks.prisma.user.findUnique.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("creates public accounts as USER and ignores malicious role payloads", async () => {
    const tx = {
      user: {
        create: vi.fn().mockResolvedValue({
          id: "user_1",
          name: "Cliente Uno",
          email: "cliente@example.test",
          phone: "6141234567",
          role: "USER",
        }),
      },
      customer: {
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "customer_1" }),
        update: vi.fn(),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) =>
      callback(tx)
    );

    const res = await registerPost(
      registerRequest(validRegisterBody({ role: "SUPER_ADMIN" }))
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toMatchObject({
      id: "user_1",
      email: "cliente@example.test",
      role: "USER",
      customerId: "customer_1",
    });
    expect(body.passwordHash).toBeUndefined();
    expect(tx.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          role: "USER",
          isActive: true,
        }),
      })
    );
    expect(tx.customer.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user_1",
          normalizedPhone: "526141234567",
          normalizedEmail: "cliente@example.test",
        }),
      })
    );
  });

  it("rejects duplicate registration emails", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: "existing_user" });

    const res = await registerPost(registerRequest(validRegisterBody()));
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.error).toBe("EMAIL_IN_USE");
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects weak passwords before creating a user", async () => {
    const res = await registerPost(
      registerRequest(
        validRegisterBody({
          password: "abcdefghij",
          confirmPassword: "abcdefghij",
        })
      )
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe("PASSWORD_NEEDS_NUMBERS");
    expect(mocks.hash).not.toHaveBeenCalled();
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("logs in active users and never returns passwordHash", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user_1",
      name: "Cliente Uno",
      email: "cliente@example.test",
      phone: "6141234567",
      role: "USER",
      isActive: true,
      passwordHash: "hashed_password",
    });

    const res = await loginPost(
      loginRequest({
        email: "CLIENTE@example.test",
        password: "Cliente1234",
      })
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.user).toMatchObject({
      id: "user_1",
      email: "cliente@example.test",
      role: "USER",
    });
    expect(body.user.passwordHash).toBeUndefined();
    expect(res.headers.get("set-cookie")).toContain("session=");
  });

  it("rejects inactive users with a generic login error", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user_1",
      role: "USER",
      isActive: false,
      passwordHash: "hashed_password",
    });

    const res = await loginPost(
      loginRequest({
        email: "cliente@example.test",
        password: "Cliente1234",
      })
    );
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ error: "INVALID_CREDENTIALS" });
  });

  it("returns a safe current-user payload", async () => {
    mocks.requireAuth.mockResolvedValue({ sub: "user_1", role: "USER" });
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user_1",
      name: "Cliente Uno",
      email: "cliente@example.test",
      phone: "6141234567",
      role: "USER",
      isActive: true,
      passwordHash: "never_return",
      customerProfile: { id: "customer_1" },
    });

    const res = await meGet();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      id: "user_1",
      name: "Cliente Uno",
      email: "cliente@example.test",
      phone: "6141234567",
      role: "USER",
      isActive: true,
      customerId: "customer_1",
    });
    expect(body.passwordHash).toBeUndefined();
  });
});

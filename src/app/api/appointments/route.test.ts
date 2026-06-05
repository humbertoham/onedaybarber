import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consumeRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "203.0.113.90"),
  getAuthFromRequest: vi.fn(),
  createAppointment: vi.fn(),
  createMercadoPagoAppointmentPreference: vi.fn(),
  getSiteBaseUrl: vi.fn(() => "https://oneday.example"),
  buildCancellationUrl: vi.fn(
    (_baseUrl: string, token: string) => `https://oneday.example/cancelar/${token}`
  ),
  prisma: {
    adminAuditLog: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/rate-limit", () => ({
  consumeRateLimit: mocks.consumeRateLimit,
  getClientIp: mocks.getClientIp,
}));

vi.mock("@/lib/auth", () => ({
  getAuthFromRequest: mocks.getAuthFromRequest,
}));

vi.mock("@/lib/barbershop", () => {
  class BarbershopError extends Error {
    constructor(public code: string, message = code) {
      super(message);
    }
  }

  return {
    BarbershopError,
    createAppointment: mocks.createAppointment,
  };
});

vi.mock("@/lib/appointment-payments", () => ({
  createMercadoPagoAppointmentPreference: mocks.createMercadoPagoAppointmentPreference,
  getSiteBaseUrl: mocks.getSiteBaseUrl,
}));

vi.mock("@/lib/appointment-cancellation", () => ({
  buildCancellationUrl: mocks.buildCancellationUrl,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mocks.prisma,
}));

import { POST } from "./route";

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    serviceId: "service_1",
    barberId: "barber_1",
    date: "2026-05-11",
    time: "10:00",
    paymentMethod: "CASH",
    acceptedPolicy: true,
    customer: {
      fullName: "Cliente Uno",
      phone: "6141234567",
      email: "cliente@example.test",
    },
    ...overrides,
  };
}

function request(body: Record<string, unknown>) {
  return new Request("https://example.test/api/appointments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("appointment API hardening", () => {
  beforeEach(() => {
    mocks.consumeRateLimit.mockResolvedValue({
      limited: false,
      remaining: 4,
      retryAfter: 0,
    });
    mocks.getAuthFromRequest.mockResolvedValue({ sub: "user_1", role: "USER" });
    mocks.createAppointment.mockResolvedValue({
      id: "appointment_1",
      paymentMethod: "CASH",
      cancellationToken: "cancel_token",
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rate limits public booking attempts", async () => {
    mocks.consumeRateLimit.mockResolvedValue({
      limited: true,
      remaining: 0,
      retryAfter: 60,
    });

    const res = await POST(request(validBody()));
    const body = await res.json();

    expect(res.status).toBe(429);
    expect(body).toMatchObject({ ok: false, error: "RATE_LIMITED" });
    expect(mocks.consumeRateLimit).toHaveBeenCalledWith(
      "booking:203.0.113.90:526141234567:cliente@example.test",
      { limit: 5, windowMs: 15 * 60 * 1000 }
    );
    expect(mocks.createAppointment).not.toHaveBeenCalled();
  });

  it("rejects filled honeypot submissions before creating an appointment", async () => {
    const res = await POST(request(validBody({ website: "https://spam.test" })));

    expect(res.status).toBe(400);
    expect(mocks.consumeRateLimit).not.toHaveBeenCalled();
    expect(mocks.createAppointment).not.toHaveBeenCalled();
  });

  it("uses session identity and strips untrusted client appointment fields", async () => {
    const res = await POST(
      request(
        validBody({
          userId: "attacker",
          priceCents: 1,
          status: "CONFIRMED",
          paymentStatus: "PAID",
        })
      )
    );

    expect(res.status).toBe(201);
    expect(mocks.createAppointment).toHaveBeenCalledWith({
      serviceId: "service_1",
      barberId: "barber_1",
      date: "2026-05-11",
      time: "10:00",
      paymentMethod: "CASH",
      acceptedPolicy: true,
      customer: {
        fullName: "Cliente Uno",
        phone: "6141234567",
        email: "cliente@example.test",
      },
      notes: undefined,
      userId: "user_1",
    });
  });
});

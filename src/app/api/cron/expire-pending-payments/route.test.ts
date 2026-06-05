import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  expireOldPendingPaymentAppointments: vi.fn(),
  logAdminAudit: vi.fn(),
  prisma: {},
}));

vi.mock("@/lib/barbershop", () => ({
  PAYMENT_HOLD_MINUTES: 30,
  expireOldPendingPaymentAppointments: mocks.expireOldPendingPaymentAppointments,
}));

vi.mock("@/lib/admin-audit", () => ({
  logAdminAudit: mocks.logAdminAudit,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mocks.prisma,
}));

import { GET, POST } from "./route";

function req(secret?: string) {
  return new Request("https://example.test/api/cron/expire-pending-payments", {
    method: "POST",
    headers: secret ? { authorization: `Bearer ${secret}` } : undefined,
  });
}

describe("pending payment expiration cron route", () => {
  beforeEach(() => {
    process.env.CRON_SECRET = "cron-secret";
    mocks.expireOldPendingPaymentAppointments.mockResolvedValue({
      appointments: 2,
      payments: 2,
    });
    mocks.logAdminAudit.mockResolvedValue(undefined);
  });

  afterEach(() => {
    delete process.env.CRON_SECRET;
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("rejects requests when the cron secret is missing", async () => {
    delete process.env.CRON_SECRET;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const res = await POST(req("cron-secret"));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toEqual({ ok: false, error: "UNAUTHORIZED" });
    expect(warn).toHaveBeenCalledWith(
      "CRON_SECRET is not configured for pending-payment expiration."
    );
    expect(mocks.expireOldPendingPaymentAppointments).not.toHaveBeenCalled();
  });

  it("rejects invalid secrets without leaking the configured value", async () => {
    process.env.CRON_SECRET = "super-secret-value";

    const res = await POST(req("wrong-secret"));
    const text = await res.text();

    expect(res.status).toBe(401);
    expect(text).not.toContain("super-secret-value");
    expect(mocks.expireOldPendingPaymentAppointments).not.toHaveBeenCalled();
  });

  it("accepts valid POST requests and returns expired count", async () => {
    const res = await POST(req("cron-secret"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      expiredCount: 2,
    });
    expect(typeof body.durationMs).toBe("number");
    expect(mocks.expireOldPendingPaymentAppointments).toHaveBeenCalledOnce();
    expect(mocks.logAdminAudit).toHaveBeenCalledWith(
      mocks.prisma,
      expect.objectContaining({
        action: "CRON_PENDING_PAYMENT_EXPIRATION_RUN",
        entityType: "Cron",
        metadata: expect.objectContaining({
          expiredCount: 2,
          holdMinutes: 30,
          triggeredBy: "cron",
        }),
      })
    );
  });

  it("allows GET with the same authorization requirement", async () => {
    const res = await GET(req("cron-secret"));

    expect(res.status).toBe(200);
    expect(mocks.expireOldPendingPaymentAppointments).toHaveBeenCalledOnce();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getUserFromSession: vi.fn(),
  enforceAdminMutationRateLimit: vi.fn(),
  expireOldPendingPaymentAppointments: vi.fn(),
  logAdminAudit: vi.fn(),
  prisma: {},
}));

vi.mock("@/app/api/admin/_utils", () => ({
  requireAdmin: mocks.requireAdmin,
  getUserFromSession: mocks.getUserFromSession,
}));

vi.mock("@/lib/api-security", () => ({
  enforceAdminMutationRateLimit: mocks.enforceAdminMutationRateLimit,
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

import { POST } from "./route";

function req() {
  return new Request(
    "https://example.test/api/admin/maintenance/expire-pending-payments",
    { method: "POST" }
  ) as any;
}

describe("admin pending payment maintenance route", () => {
  beforeEach(() => {
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.getUserFromSession.mockResolvedValue({ id: "admin_1" });
    mocks.enforceAdminMutationRateLimit.mockResolvedValue(null);
    mocks.expireOldPendingPaymentAppointments.mockResolvedValue({
      appointments: 1,
      payments: 1,
    });
    mocks.logAdminAudit.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated users before running maintenance", async () => {
    const unauthorized = Response.json({ error: "UNAUTHORIZED" }, { status: 401 });
    mocks.requireAdmin.mockResolvedValue(unauthorized as any);

    const res = await POST(req());

    expect(res.status).toBe(401);
    expect(mocks.expireOldPendingPaymentAppointments).not.toHaveBeenCalled();
  });

  it("rejects normal users through requireAdmin", async () => {
    const unauthorized = Response.json({ error: "UNAUTHORIZED" }, { status: 401 });
    mocks.requireAdmin.mockResolvedValue(unauthorized as any);

    const res = await POST(req());

    expect(res.status).toBe(401);
    expect(mocks.expireOldPendingPaymentAppointments).not.toHaveBeenCalled();
  });

  it("lets admins run the same expiration function manually", async () => {
    const res = await POST(req());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, expiredCount: 1 });
    expect(mocks.enforceAdminMutationRateLimit).toHaveBeenCalledWith(
      expect.any(Request),
      "admin_1",
      "maintenance:expire-pending-payments"
    );
    expect(mocks.expireOldPendingPaymentAppointments).toHaveBeenCalledOnce();
    expect(mocks.logAdminAudit).toHaveBeenCalledWith(
      mocks.prisma,
      expect.objectContaining({
        actorId: "admin_1",
        action: "ADMIN_PENDING_PAYMENT_EXPIRATION_RUN",
        entityType: "Maintenance",
        metadata: expect.objectContaining({
          expiredCount: 1,
          triggeredBy: "admin",
        }),
      })
    );
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getUserFromSession: vi.fn(),
  parseAnalyticsFilters: vi.fn(),
  getAnalyticsAppointments: vi.fn(),
  analyticsAppointmentsToCsv: vi.fn(),
  prisma: {
    adminAuditLog: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/app/api/admin/_utils", () => ({
  requireAdmin: mocks.requireAdmin,
  getUserFromSession: mocks.getUserFromSession,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mocks.prisma,
}));

vi.mock("@/lib/admin-analytics", () => ({
  parseAnalyticsFilters: mocks.parseAnalyticsFilters,
  getAnalyticsAppointments: mocks.getAnalyticsAppointments,
  analyticsAppointmentsToCsv: mocks.analyticsAppointmentsToCsv,
}));

import { GET } from "./route";

function req() {
  return new Request("https://example.test/api/admin/analytics/export?preset=month") as any;
}

describe("admin analytics CSV export route", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-admin users before exporting", async () => {
    const unauthorized = Response.json({ error: "UNAUTHORIZED" }, { status: 401 }) as any;
    mocks.requireAdmin.mockResolvedValue(unauthorized);

    const res = await GET(req());

    expect(res.status).toBe(401);
    expect(mocks.getAnalyticsAppointments).not.toHaveBeenCalled();
  });

  it("exports filtered CSV without exposing sensitive fields", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.getUserFromSession.mockResolvedValue({ id: "admin_1" });
    mocks.parseAnalyticsFilters.mockReturnValue({
      dateFrom: "2026-05-01",
      dateTo: "2026-05-31",
    });
    mocks.getAnalyticsAppointments.mockResolvedValue([{ id: "appointment_1" }]);
    mocks.analyticsAppointmentsToCsv.mockReturnValue(
      "date,customer,phone\n2026-05-01,Cliente Uno,6141234567"
    );

    const res = await GET(req());
    const csv = await res.text();

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(csv).toContain("Cliente Uno");
    expect(csv).not.toContain("passwordHash");
    expect(csv).not.toContain("token");
    expect(mocks.prisma.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: "admin_1",
          action: "EXPORT_ANALYTICS_CSV",
          entityType: "Analytics",
        }),
      })
    );
  });
});

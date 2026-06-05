import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getUserFromSession: vi.fn(),
  logAdminAudit: vi.fn(),
  prisma: {
    barber: {
      findUnique: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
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

vi.mock("@/lib/admin-audit", () => ({
  logAdminAudit: mocks.logAdminAudit,
}));

import { DELETE, PATCH } from "./route";

function req(body?: unknown) {
  return new Request("https://example.test/api/admin/barbers/barber_1", {
    method: body ? "PATCH" : "DELETE",
    body: body ? JSON.stringify(body) : undefined,
    headers: body ? { "Content-Type": "application/json" } : undefined,
  }) as any;
}

function ctx(id = "barber_1") {
  return { params: Promise.resolve({ id }) };
}

describe("admin barber detail route", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("edits barber details without image fields", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.getUserFromSession.mockResolvedValue({ id: "admin_1" });
    mocks.prisma.barber.update.mockResolvedValue({
      id: "barber_1",
      name: "Tony Updated",
      bio: null,
      specialties: ["Fade"],
      isActive: false,
    });

    const legacyImageField = ["image", "Url"].join("");
    const res = await PATCH(
      req({
        name: "Tony Updated",
        bio: "",
        specialties: "Fade",
        isActive: false,
        [legacyImageField]: "https://example.test/file.jpg",
        photo: "data:image/png;base64,heavy",
      }),
      ctx()
    );

    expect(res.status).toBe(200);
    expect(mocks.prisma.barber.update).toHaveBeenCalledWith({
      where: { id: "barber_1" },
      data: {
        name: "Tony Updated",
        bio: null,
        specialties: ["Fade"],
        isActive: false,
      },
    });
  });

  it("blocks deleting a barber with appointments and tells the admin to deactivate", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.prisma.barber.findUnique.mockResolvedValue({
      id: "barber_1",
      name: "Tony Barber",
      _count: { appointments: 2, blockedSlots: 0 },
    });

    const res = await DELETE(req(), ctx());
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body).toMatchObject({
      error: "BARBER_HAS_APPOINTMENTS",
    });
    expect(body.message).toContain("Desactívalo");
    expect(mocks.prisma.barber.delete).not.toHaveBeenCalled();
  });

  it("deletes a barber only when no appointments exist", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.getUserFromSession.mockResolvedValue({ id: "admin_1" });
    mocks.prisma.barber.findUnique.mockResolvedValue({
      id: "barber_1",
      name: "Tony Barber",
      _count: { appointments: 0, blockedSlots: 1 },
    });
    mocks.prisma.barber.delete.mockResolvedValue({ id: "barber_1" });

    const res = await DELETE(req(), ctx());

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(mocks.prisma.barber.delete).toHaveBeenCalledWith({
      where: { id: "barber_1" },
    });
    expect(mocks.logAdminAudit).toHaveBeenCalledWith(
      mocks.prisma,
      expect.objectContaining({
        action: "BARBER_DELETED",
        entityId: "barber_1",
      })
    );
  });
});

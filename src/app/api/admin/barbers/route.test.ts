import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getUserFromSession: vi.fn(),
  logAdminAudit: vi.fn(),
  prisma: {
    barber: {
      create: vi.fn(),
      findMany: vi.fn(),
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

import { GET, POST } from "./route";

function req(body?: unknown) {
  return new Request("https://example.test/api/admin/barbers", {
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
    headers: body ? { "Content-Type": "application/json" } : undefined,
  }) as any;
}

describe("admin barber collection route", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns barbers for the admin management page", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.prisma.barber.findMany.mockResolvedValue([]);

    const res = await GET(req());

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [] });
    expect(mocks.prisma.barber.findMany).toHaveBeenCalledWith({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
  });

  it("creates a barber without image data and ignores legacy image-like fields", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    mocks.getUserFromSession.mockResolvedValue({ id: "admin_1" });
    mocks.prisma.barber.create.mockResolvedValue({
      id: "barber_1",
      name: "Tony Barber",
      bio: "Fade y barba",
      specialties: ["Fade", "Barba"],
      isActive: true,
    });

    const legacyImageField = ["image", "Url"].join("");
    const res = await POST(
      req({
        name: "Tony Barber",
        bio: "Fade y barba",
        specialties: "Fade, Barba",
        isActive: true,
        [legacyImageField]: "https://example.test/photo.jpg",
        image: "data:image/png;base64,heavy",
        photo: "data:image/png;base64,heavy",
        avatar: "https://example.test/avatar.jpg",
      })
    );

    expect(res.status).toBe(201);
    expect(mocks.prisma.barber.create).toHaveBeenCalledWith({
      data: {
        name: "Tony Barber",
        bio: "Fade y barba",
        specialties: ["Fade", "Barba"],
        isActive: true,
      },
    });
    expect(JSON.stringify(mocks.prisma.barber.create.mock.calls[0])).not.toContain("base64");
    expect(JSON.stringify(mocks.prisma.barber.create.mock.calls[0])).not.toContain("photo");
  });
});

import { describe, expect, it, vi, afterEach } from "vitest";

const mocks = vi.hoisted(() => ({
  getAuthFromRequest: vi.fn(),
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  getAuthFromRequest: mocks.getAuthFromRequest,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mocks.prisma,
}));

import { requireAdmin } from "./_utils";

function req() {
  return new Request("https://example.test/api/admin/dashboard") as any;
}

describe("admin auth utilities", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects normal users from admin APIs", async () => {
    mocks.getAuthFromRequest.mockResolvedValue({ sub: "user_1", role: "USER" });
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user_1",
      role: "USER",
      isActive: true,
    });

    const response = await requireAdmin(req());
    expect(response?.status).toBe(401);
    await expect(response?.json()).resolves.toEqual({ error: "UNAUTHORIZED" });
  });

  it("allows active admins and super admins", async () => {
    mocks.getAuthFromRequest.mockResolvedValue({ sub: "admin_1", role: "SUPER_ADMIN" });
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "admin_1",
      role: "SUPER_ADMIN",
      isActive: true,
    });

    await expect(requireAdmin(req())).resolves.toBeNull();
  });
});

import { Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  assertNotLastSuperAdmin,
  buildUserAuditMetadata,
  countActiveSuperAdmins,
  normalizeEmailForLogin,
  normalizeName,
  passwordPolicyMessage,
  validatePassword,
} from "./user-management";

describe("validatePassword", () => {
  it("rejects passwords under 10 chars", () => {
    expect(validatePassword("Short1")).toEqual({
      ok: false,
      code: "PASSWORD_TOO_SHORT",
    });
  });

  it("rejects passwords without letters", () => {
    expect(validatePassword("1234567890")).toEqual({
      ok: false,
      code: "PASSWORD_NEEDS_LETTERS",
    });
  });

  it("rejects passwords without numbers", () => {
    expect(validatePassword("OnlyLetters")).toEqual({
      ok: false,
      code: "PASSWORD_NEEDS_NUMBERS",
    });
  });

  it("rejects passwords with whitespace", () => {
    expect(validatePassword("hello world1")).toEqual({
      ok: false,
      code: "PASSWORD_HAS_WHITESPACE",
    });
  });

  it("rejects very common passwords", () => {
    expect(validatePassword("password123")).toEqual({
      ok: false,
      code: "PASSWORD_TOO_COMMON",
    });
  });

  it("accepts a strong enough password", () => {
    expect(validatePassword("Onedaybarberia2025!")).toEqual({ ok: true });
  });

  it("non-string values are treated as too short", () => {
    expect(validatePassword(undefined)).toEqual({
      ok: false,
      code: "PASSWORD_TOO_SHORT",
    });
    expect(validatePassword(null)).toEqual({
      ok: false,
      code: "PASSWORD_TOO_SHORT",
    });
    expect(validatePassword(123)).toEqual({
      ok: false,
      code: "PASSWORD_TOO_SHORT",
    });
  });

  it("provides Spanish messages for each code", () => {
    expect(passwordPolicyMessage("PASSWORD_TOO_SHORT")).toContain("10 caracteres");
    expect(passwordPolicyMessage("PASSWORD_TOO_LONG")).toContain("larga");
    expect(passwordPolicyMessage("PASSWORD_NEEDS_LETTERS")).toContain("letra");
    expect(passwordPolicyMessage("PASSWORD_NEEDS_NUMBERS")).toContain("numero");
    expect(passwordPolicyMessage("PASSWORD_HAS_WHITESPACE")).toContain("espacios");
    expect(passwordPolicyMessage("PASSWORD_TOO_COMMON")).toContain("comun");
  });
});

describe("normalizeEmailForLogin", () => {
  it("lowercases and trims valid emails", () => {
    expect(normalizeEmailForLogin("  Cliente@Example.COM ")).toBe(
      "cliente@example.com"
    );
  });

  it("rejects malformed values", () => {
    expect(normalizeEmailForLogin("not-an-email")).toBeNull();
    expect(normalizeEmailForLogin("")).toBeNull();
    expect(normalizeEmailForLogin(null)).toBeNull();
  });
});

describe("normalizeName", () => {
  it("collapses whitespace and trims", () => {
    expect(normalizeName("  Juan   Perez  ")).toBe("Juan Perez");
  });

  it("rejects names that are too short", () => {
    expect(normalizeName("J")).toBeNull();
  });

  it("rejects names that exceed 80 chars", () => {
    expect(normalizeName("J".repeat(81))).toBeNull();
  });
});

describe("countActiveSuperAdmins", () => {
  it("filters by role and isActive", async () => {
    const count = vi.fn().mockResolvedValue(2);
    const db = { user: { count } } as never;
    await expect(countActiveSuperAdmins(db)).resolves.toBe(2);
    expect(count).toHaveBeenCalledWith({
      where: { role: "SUPER_ADMIN", isActive: true },
    });
  });
});

describe("assertNotLastSuperAdmin", () => {
  function makeDb(activeCount: number) {
    return { user: { count: vi.fn().mockResolvedValue(activeCount) } } as never;
  }

  it("does nothing when target stays an active SUPER_ADMIN", async () => {
    const db = makeDb(1);
    await expect(
      assertNotLastSuperAdmin(
        db,
        { id: "u1", role: Role.SUPER_ADMIN, isActive: true },
        { newRole: Role.SUPER_ADMIN, newActive: true }
      )
    ).resolves.toBeUndefined();
  });

  it("does nothing when target is not currently an active SUPER_ADMIN", async () => {
    const db = makeDb(0);
    await expect(
      assertNotLastSuperAdmin(
        db,
        { id: "u1", role: Role.ADMIN, isActive: true },
        { newRole: Role.USER }
      )
    ).resolves.toBeUndefined();
  });

  it("blocks demotion of the only active SUPER_ADMIN", async () => {
    const db = makeDb(1);
    await expect(
      assertNotLastSuperAdmin(
        db,
        { id: "u1", role: Role.SUPER_ADMIN, isActive: true },
        { newRole: Role.ADMIN }
      )
    ).rejects.toMatchObject({ code: "LAST_SUPER_ADMIN_DEMOTION" });
  });

  it("blocks deactivation of the only active SUPER_ADMIN", async () => {
    const db = makeDb(1);
    await expect(
      assertNotLastSuperAdmin(
        db,
        { id: "u1", role: Role.SUPER_ADMIN, isActive: true },
        { newActive: false }
      )
    ).rejects.toMatchObject({ code: "LAST_SUPER_ADMIN_DEACTIVATION" });
  });

  it("allows demotion when at least 2 active SUPER_ADMINs exist", async () => {
    const db = makeDb(2);
    await expect(
      assertNotLastSuperAdmin(
        db,
        { id: "u1", role: Role.SUPER_ADMIN, isActive: true },
        { newRole: Role.ADMIN }
      )
    ).resolves.toBeUndefined();
  });
});

describe("buildUserAuditMetadata", () => {
  it("never includes password-related fields", () => {
    const meta = buildUserAuditMetadata({
      targetUserId: "u1",
      targetEmail: "user@example.com",
      oldRole: Role.USER,
      newRole: Role.ADMIN,
      oldActive: true,
      newActive: false,
      oldName: "Juan",
      newName: "Juan P.",
      reason: "promoted to manage agenda",
    }) as Record<string, unknown>;

    expect(meta.targetUserId).toBe("u1");
    expect(meta.targetEmail).toBe("user@example.com");
    expect(meta.oldRole).toBe("USER");
    expect(meta.newRole).toBe("ADMIN");
    expect(meta.oldActive).toBe(true);
    expect(meta.newActive).toBe(false);
    expect(meta.oldName).toBe("Juan");
    expect(meta.newName).toBe("Juan P.");
    expect(meta.reason).toBe("promoted to manage agenda");
    const stringified = JSON.stringify(meta).toLowerCase();
    expect(stringified).not.toContain("password");
    expect(stringified).not.toContain("hash");
    expect(stringified).not.toContain("token");
  });

  it("clamps reason length to 200 chars", () => {
    const meta = buildUserAuditMetadata({
      targetUserId: "u1",
      reason: "x".repeat(500),
    }) as Record<string, unknown>;
    expect(typeof meta.reason).toBe("string");
    expect((meta.reason as string).length).toBe(200);
  });

  it("omits optional fields when not provided", () => {
    const meta = buildUserAuditMetadata({ targetUserId: "u1" }) as Record<string, unknown>;
    expect(Object.keys(meta).sort()).toEqual(["targetUserId"]);
  });
});

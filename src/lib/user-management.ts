import type { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * User-management helpers used by /api/admin/users.
 *
 * These helpers are kept side-effect free so they can be unit-tested
 * without spinning up Prisma. The callers in route handlers are
 * responsible for combining them with `requireSuperAdmin` and
 * `logAdminAudit`.
 *
 * TODO Phase 8: add forcePasswordChange flag (User model + login flow),
 * password rotation policy, and admin-initiated reset-link emails.
 */

export type DbClient = Prisma.TransactionClient | typeof prisma;

export type PasswordPolicyError =
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_TOO_LONG"
  | "PASSWORD_NEEDS_LETTERS"
  | "PASSWORD_NEEDS_NUMBERS"
  | "PASSWORD_HAS_WHITESPACE"
  | "PASSWORD_TOO_COMMON";

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "passw0rd",
  "1234567890",
  "12345678901",
  "qwerty1234",
  "admin12345",
  "administrator",
  "letmein123",
  "welcome123",
  "iloveyou12",
]);

export type PasswordValidationResult =
  | { ok: true }
  | { ok: false; code: PasswordPolicyError };

export function validatePassword(value: unknown): PasswordValidationResult {
  if (typeof value !== "string") {
    return { ok: false, code: "PASSWORD_TOO_SHORT" };
  }

  if (/\s/.test(value)) {
    return { ok: false, code: "PASSWORD_HAS_WHITESPACE" };
  }

  if (value.length < 10) {
    return { ok: false, code: "PASSWORD_TOO_SHORT" };
  }

  if (value.length > 128) {
    return { ok: false, code: "PASSWORD_TOO_LONG" };
  }

  if (!/[A-Za-z]/.test(value)) {
    return { ok: false, code: "PASSWORD_NEEDS_LETTERS" };
  }

  if (!/[0-9]/.test(value)) {
    return { ok: false, code: "PASSWORD_NEEDS_NUMBERS" };
  }

  if (COMMON_PASSWORDS.has(value.toLowerCase())) {
    return { ok: false, code: "PASSWORD_TOO_COMMON" };
  }

  return { ok: true };
}

export function passwordPolicyMessage(code: PasswordPolicyError): string {
  switch (code) {
    case "PASSWORD_TOO_SHORT":
      return "La contrasena debe tener al menos 10 caracteres.";
    case "PASSWORD_TOO_LONG":
      return "La contrasena es demasiado larga.";
    case "PASSWORD_NEEDS_LETTERS":
      return "La contrasena debe incluir al menos una letra.";
    case "PASSWORD_NEEDS_NUMBERS":
      return "La contrasena debe incluir al menos un numero.";
    case "PASSWORD_HAS_WHITESPACE":
      return "La contrasena no puede contener espacios.";
    case "PASSWORD_TOO_COMMON":
      return "La contrasena es demasiado comun. Elige una mas segura.";
  }
}

export function normalizeEmailForLogin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  // Minimal sanity check: must contain @ and a dot in domain.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return trimmed;
}

export function normalizeName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length < 2 || trimmed.length > 80) return null;
  return trimmed;
}

/**
 * Reads the count of currently-active SUPER_ADMIN accounts from the DB.
 */
export async function countActiveSuperAdmins(db: DbClient): Promise<number> {
  return db.user.count({
    where: { role: "SUPER_ADMIN", isActive: true },
  });
}

export type LastSuperAdminViolation =
  | "LAST_SUPER_ADMIN_DEMOTION"
  | "LAST_SUPER_ADMIN_DEACTIVATION";

/**
 * Throws a typed error if applying `change` would leave zero active
 * SUPER_ADMIN accounts in the system.
 *
 * `change` describes the *intended* mutation against `target` (the user
 * being modified). The function only re-counts when the change could
 * reduce the active super-admin pool.
 */
export async function assertNotLastSuperAdmin(
  db: DbClient,
  target: { id: string; role: Role; isActive: boolean },
  change: { newRole?: Role; newActive?: boolean }
): Promise<void> {
  const willStayActiveSuperAdmin =
    (change.newRole ?? target.role) === "SUPER_ADMIN" &&
    (change.newActive ?? target.isActive) === true;

  // If the post-change state is still "active SUPER_ADMIN", no risk.
  if (willStayActiveSuperAdmin) return;

  // Only enforce if the *current* state was the one keeping the pool >= 1.
  if (!(target.role === "SUPER_ADMIN" && target.isActive)) return;

  const active = await countActiveSuperAdmins(db);
  // The target itself is counted in `active`, so the pool would go to active - 1.
  if (active <= 1) {
    if (change.newActive === false) {
      const error = new Error("LAST_SUPER_ADMIN_DEACTIVATION");
      (error as Error & { code: LastSuperAdminViolation }).code =
        "LAST_SUPER_ADMIN_DEACTIVATION";
      throw error;
    }
    const error = new Error("LAST_SUPER_ADMIN_DEMOTION");
    (error as Error & { code: LastSuperAdminViolation }).code =
      "LAST_SUPER_ADMIN_DEMOTION";
    throw error;
  }
}

/**
 * Builds an audit metadata object for user-management actions.
 * Strips any field that may carry secrets (passwords, hashes, tokens).
 */
export function buildUserAuditMetadata(input: {
  targetUserId: string;
  targetEmail?: string | null;
  oldRole?: Role | null;
  newRole?: Role | null;
  oldActive?: boolean | null;
  newActive?: boolean | null;
  oldName?: string | null;
  newName?: string | null;
  reason?: string | null;
}): Prisma.InputJsonValue {
  const meta: Record<string, unknown> = {
    targetUserId: input.targetUserId,
  };
  if (input.targetEmail) meta.targetEmail = input.targetEmail;
  if (input.oldRole) meta.oldRole = input.oldRole;
  if (input.newRole) meta.newRole = input.newRole;
  if (typeof input.oldActive === "boolean") meta.oldActive = input.oldActive;
  if (typeof input.newActive === "boolean") meta.newActive = input.newActive;
  if (input.oldName) meta.oldName = input.oldName;
  if (input.newName) meta.newName = input.newName;
  if (input.reason) meta.reason = String(input.reason).slice(0, 200);
  return meta as Prisma.InputJsonValue;
}

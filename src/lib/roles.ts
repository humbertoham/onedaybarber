export type AuthRole = "USER" | "ADMIN" | "SUPER_ADMIN";

export const AUTH_ROLES: readonly AuthRole[] = ["USER", "ADMIN", "SUPER_ADMIN"];

export function isAdminRole(role: AuthRole | string | null | undefined) {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function isSuperAdminRole(role: AuthRole | string | null | undefined) {
  return role === "SUPER_ADMIN";
}

export function canManageUsers(role: AuthRole | string | null | undefined) {
  return isSuperAdminRole(role);
}

/**
 * Validates whether `actorRole` may transition a user's role from
 * `currentRole` to `newRole`.
 *
 *  - SUPER_ADMIN can promote/demote any account, including other SUPER_ADMIN.
 *  - ADMIN cannot change roles at all.
 *  - USER cannot change roles.
 *
 * The caller is still responsible for checking the "last active SUPER_ADMIN"
 * guard via `assertNotLastSuperAdmin` before applying a destructive change.
 */
export function canChangeRole(
  actorRole: AuthRole | string | null | undefined,
  _currentRole: AuthRole | string | null | undefined,
  newRole: AuthRole | string | null | undefined
): boolean {
  if (!isSuperAdminRole(actorRole)) return false;
  return AUTH_ROLES.includes(newRole as AuthRole);
}

/**
 * Returns true if `actorRole` may toggle the `isActive` flag of a user with
 * the given `targetRole`.
 *
 *  - SUPER_ADMIN: yes, on any role (USER / ADMIN / SUPER_ADMIN).
 *    The "last active SUPER_ADMIN" guard must still be enforced.
 *  - ADMIN: no — Phase 7 reserves activate/deactivate for SUPER_ADMIN only.
 */
export function canToggleActive(
  actorRole: AuthRole | string | null | undefined,
  _targetRole: AuthRole | string | null | undefined
): boolean {
  return isSuperAdminRole(actorRole);
}

/**
 * Returns true if `actorRole` may reset the password of a user with role
 * `targetRole`. Only SUPER_ADMIN can reset passwords from the panel.
 */
export function canResetPassword(
  actorRole: AuthRole | string | null | undefined,
  _targetRole: AuthRole | string | null | undefined
): boolean {
  return isSuperAdminRole(actorRole);
}

export function parseRole(value: unknown): AuthRole | null {
  if (typeof value !== "string") return null;
  const upper = value.toUpperCase();
  return (AUTH_ROLES as readonly string[]).includes(upper) ? (upper as AuthRole) : null;
}

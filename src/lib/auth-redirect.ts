import type { AuthRole } from "@/lib/roles";
import { isAdminRole } from "@/lib/roles";

const DEFAULT_USER_REDIRECT = "/cuenta";
const DEFAULT_ADMIN_REDIRECT = "/admin";

export function sanitizeNextPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//")) return null;

  try {
    const parsed = new URL(trimmed, "https://one-day.local");
    if (parsed.origin !== "https://one-day.local") return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function getDefaultRedirectForRole(role: AuthRole | string | null | undefined) {
  return isAdminRole(role) ? DEFAULT_ADMIN_REDIRECT : DEFAULT_USER_REDIRECT;
}

export function getPostLoginRedirect(
  role: AuthRole | string | null | undefined,
  next: unknown
) {
  const safeNext = sanitizeNextPath(next);
  if (!safeNext) return getDefaultRedirectForRole(role);
  if (safeNext.startsWith("/admin") && !isAdminRole(role)) return "/no-autorizado";
  return safeNext;
}

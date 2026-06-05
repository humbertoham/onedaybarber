import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type AdminAuditAction =
  | "APPOINTMENT_STATUS_UPDATED"
  | "APPOINTMENT_CANCELLED_BY_ADMIN"
  | "APPOINTMENT_MARKED_NO_SHOW"
  | "PENALTY_CREATED"
  | "PENALTY_MARKED_PAID"
  | "PENALTY_WAIVED"
  | "BOOKING_BLOCKED_BY_PENALTY"
  | "BLOCKED_SLOT_CREATED"
  | "BLOCKED_SLOT_DELETED"
  | "BARBER_CREATED"
  | "SERVICE_UPDATED"
  | "BARBER_UPDATED"
  | "BARBER_DELETED"
  | "CANCELLATION_LINK_CREATED"
  | "LOGIN_SUCCESS_ADMIN"
  | "LOGIN_FAILED"
  | "REGISTER_SUCCESS"
  | "BOOKING_CREATED"
  | "BOOKING_BLOCKED_RATE_LIMIT"
  | "SECURITY_RATE_LIMIT_HIT"
  | "EXPORT_ANALYTICS_CSV"
  | "CRON_PENDING_PAYMENT_EXPIRATION_RUN"
  | "ADMIN_PENDING_PAYMENT_EXPIRATION_RUN"
  | "TOKEN_BALANCE_ADJUSTED"
  | "MANUAL_PURCHASE_CREATED"
  | "PACK_PURCHASE_GRANTED"
  | "PACK_PURCHASE_PAUSED"
  | "PACK_CREATED"
  | "PACK_UPDATED"
  | "PACK_DELETED"
  // Phase 7 — user management
  | "USER_CREATED"
  | "USER_UPDATED"
  | "USER_ROLE_CHANGED"
  | "USER_ACTIVATED"
  | "USER_DEACTIVATED"
  | "USER_PASSWORD_RESET"
  | "SUPER_ADMIN_CREATED"
  | "LAST_SUPER_ADMIN_ACTION_BLOCKED";

const SENSITIVE_KEY_RE = /(password|hash|token|secret|raw|payload|webhook|authorization|cookie)/i;

export function sanitizeAuditMetadata(
  metadata: Prisma.InputJsonValue | undefined
): Prisma.InputJsonValue | undefined {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return metadata;
  }

  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata as Record<string, unknown>)) {
    cleaned[key] = SENSITIVE_KEY_RE.test(key) ? "[redacted]" : value;
  }
  return cleaned as Prisma.InputJsonValue;
}

export async function logAdminAudit(
  db: DbClient,
  input: {
    actorId?: string | null;
    action: AdminAuditAction;
    entityType: string;
    entityId: string;
    metadata?: Prisma.InputJsonValue;
  }
) {
  try {
    await db.adminAuditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: sanitizeAuditMetadata(input.metadata) ?? undefined,
      },
    });
  } catch (error) {
    console.error("ADMIN_AUDIT_LOG_FAILED", {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function getRecentAuditLogs(
  limit = 12,
  filters: { action?: string; entityType?: string; entityId?: string } = {}
) {
  const where: Prisma.AdminAuditLogWhereInput = {};
  if (filters.action) where.action = filters.action;
  if (filters.entityType) where.entityType = filters.entityType;
  if (filters.entityId) where.entityId = filters.entityId;

  return prisma.adminAuditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
  });
}

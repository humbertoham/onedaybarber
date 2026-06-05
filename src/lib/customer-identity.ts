import { CustomerPenaltyStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { logAdminAudit } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export function normalizePhone(phone: string | null | undefined) {
  const digits = String(phone ?? "").replace(/\D+/g, "");
  if (!digits) return "";
  if (digits.startsWith("52") && digits.length >= 12) return digits.slice(0, 15);
  if (digits.length === 10) return `52${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `52${digits.slice(1)}`;
  return digits.slice(0, 15);
}

export function getPhoneIdentityVariants(phone: string | null | undefined) {
  const digits = String(phone ?? "").replace(/\D+/g, "");
  const normalized = normalizePhone(phone);
  const variants = new Set<string>();
  if (digits) variants.add(digits.slice(0, 15));
  if (normalized) variants.add(normalized);
  if (normalized.startsWith("52") && normalized.length === 12) {
    variants.add(normalized.slice(2));
  }
  if (digits.startsWith("52") && digits.length >= 12) {
    variants.add(digits.slice(2, 12));
  }
  return Array.from(variants).filter(Boolean);
}

export function normalizeEmail(email: string | null | undefined) {
  const value = String(email ?? "").trim().toLowerCase();
  return value || null;
}

export function buildCustomerIdentityWhere(input: {
  phone?: string | null;
  email?: string | null;
}) {
  const normalizedPhone = normalizePhone(input.phone);
  const phoneVariants = getPhoneIdentityVariants(input.phone);
  const normalizedEmail = normalizeEmail(input.email);

  const clauses: Prisma.CustomerWhereInput[] = [];
  if (normalizedPhone) {
    clauses.push(...phoneVariants.map((value) => ({ normalizedPhone: value })));
    clauses.push(...phoneVariants.map((value) => ({ phone: value })));
  }
  if (normalizedEmail) {
    clauses.push({ normalizedEmail });
    clauses.push({ email: normalizedEmail });
  }

  return clauses;
}

export async function findCustomerBlockingPenalty(
  db: DbClient,
  input: {
    phone?: string | null;
    email?: string | null;
    userId?: string | null;
    actorId?: string | null;
  }
) {
  const identityWhere = buildCustomerIdentityWhere(input);
  const userId = typeof input.userId === "string" && input.userId.trim() ? input.userId.trim() : null;
  const clauses = userId ? [{ userId }, ...identityWhere] : identityWhere;
  if (clauses.length === 0) return null;

  const customer = await db.customer.findFirst({
    where: {
      OR: clauses,
      penalties: { some: { status: CustomerPenaltyStatus.PENDING } },
    },
    select: {
      id: true,
      phone: true,
      email: true,
      penalties: {
        where: { status: CustomerPenaltyStatus.PENDING },
        select: { id: true, amountCents: true },
        take: 1,
      },
    },
  });

  if (customer?.penalties.length) {
    await logAdminAudit(db, {
      actorId: input.actorId ?? null,
      action: "BOOKING_BLOCKED_BY_PENALTY",
      entityType: "Customer",
      entityId: customer.id,
      metadata: {
        penaltyId: customer.penalties[0].id,
        matchedByUser: Boolean(userId),
        matchedByPhone: Boolean(input.phone),
        matchedByEmail: Boolean(input.email),
      },
    });
  }

  return customer;
}

import { NextResponse } from "next/server";
import { logAdminAudit, type AdminAuditAction } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";

type RateLimitOptions = {
  limit: number;
  windowMs: number;
};

export const RATE_LIMIT_MESSAGE =
  "Demasiados intentos. Intenta de nuevo mas tarde.";

export function rateLimitJson(retryAfter = 0) {
  return NextResponse.json(
    {
      ok: false,
      error: "RATE_LIMITED",
      message: RATE_LIMIT_MESSAGE,
    },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        ...(retryAfter > 0 ? { "Retry-After": String(retryAfter) } : {}),
      },
    }
  );
}

export async function enforceRateLimit(
  req: Request,
  key: string,
  options: RateLimitOptions,
  audit?: {
    action?: AdminAuditAction;
    entityType?: string;
    entityId?: string;
    metadata?: Record<string, unknown>;
  }
) {
  const rate = await consumeRateLimit(key, options);
  if (!rate.limited) return null;

  await logAdminAudit(prisma, {
    actorId: null,
    action: audit?.action ?? "SECURITY_RATE_LIMIT_HIT",
    entityType: audit?.entityType ?? "Security",
    entityId: audit?.entityId ?? getClientIp(req),
    metadata: {
      key,
      retryAfter: rate.retryAfter,
      ...(audit?.metadata ?? {}),
    },
  });

  return rateLimitJson(rate.retryAfter);
}

export async function enforceAdminMutationRateLimit(
  req: Request,
  actorId: string | null | undefined,
  scope: string
) {
  return enforceRateLimit(
    req,
    `admin:${scope}:${actorId ?? getClientIp(req)}`,
    { limit: 60, windowMs: 10 * 60 * 1000 },
    {
      entityType: "AdminMutation",
      entityId: scope,
      metadata: { scope },
    }
  );
}

export function hasFilledHoneypot(input: Record<string, unknown>) {
  const values = [input.website, input.company, input.honeypot];
  return values.some((value) => typeof value === "string" && value.trim().length > 0);
}

export function maskEmail(value: string | null | undefined) {
  const email = String(value ?? "").trim().toLowerCase();
  const [local, domain] = email.split("@");
  if (!local || !domain) return null;
  return `${local.slice(0, 2)}***@${domain}`;
}

import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { logAdminAudit } from "@/lib/admin-audit";
import { enforceAdminMutationRateLimit } from "@/lib/api-security";
import {
  PAYMENT_HOLD_MINUTES,
  expireOldPendingPaymentAppointments,
} from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const actor = await getUserFromSession(req);
    const limited = await enforceAdminMutationRateLimit(
      req,
      actor?.id,
      "maintenance:expire-pending-payments"
    );
    if (limited) return limited;

    const startedAt = Date.now();
    const result = await expireOldPendingPaymentAppointments();
    const durationMs = Date.now() - startedAt;

    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "ADMIN_PENDING_PAYMENT_EXPIRATION_RUN",
      entityType: "Maintenance",
      entityId: "expire-pending-payments",
      metadata: {
        expiredCount: result.appointments,
        paymentRowsExpired: result.payments,
        durationMs,
        holdMinutes: PAYMENT_HOLD_MINUTES,
        triggeredBy: "admin",
      },
    });

    return NextResponse.json(
      {
        ok: true,
        expiredCount: result.appointments,
        durationMs,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

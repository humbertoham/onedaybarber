import { NextResponse } from "next/server";
import { logAdminAudit } from "@/lib/admin-audit";
import {
  PAYMENT_HOLD_MINUTES,
  expireOldPendingPaymentAppointments,
} from "@/lib/barbershop";
import { validateCronAuthorization } from "@/lib/cron-auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function unauthorized(reason: "CRON_SECRET_MISSING" | "UNAUTHORIZED") {
  if (reason === "CRON_SECRET_MISSING") {
    console.warn("CRON_SECRET is not configured for pending-payment expiration.");
  }

  return NextResponse.json(
    { ok: false, error: "UNAUTHORIZED" },
    { status: 401, headers: { "Cache-Control": "no-store" } }
  );
}

async function runPendingPaymentExpiration(req: Request) {
  const auth = validateCronAuthorization(req.headers.get("authorization"));
  if (!auth.ok) {
    return unauthorized(auth.reason);
  }

  const startedAt = Date.now();

  try {
    const result = await expireOldPendingPaymentAppointments();
    const durationMs = Date.now() - startedAt;

    await logAdminAudit(prisma, {
      actorId: null,
      action: "CRON_PENDING_PAYMENT_EXPIRATION_RUN",
      entityType: "Cron",
      entityId: "expire-pending-payments",
      metadata: {
        expiredCount: result.appointments,
        paymentRowsExpired: result.payments,
        durationMs,
        holdMinutes: PAYMENT_HOLD_MINUTES,
        triggeredBy: "cron",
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
    console.error("CRON_PENDING_PAYMENT_EXPIRATION_FAILED", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { ok: false, error: "INTERNAL_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(req: Request) {
  return runPendingPaymentExpiration(req);
}

// Vercel Cron commonly invokes GET routes. Keep the same secret requirement.
export async function GET(req: Request) {
  return runPendingPaymentExpiration(req);
}

import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api-security";
import { cancelAppointmentByToken } from "@/lib/appointment-cancellation";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const limited = await enforceRateLimit(
      req,
      `appointment-cancel:${getClientIp(req)}`,
      { limit: 10, windowMs: 15 * 60 * 1000 },
      {
        entityType: "AppointmentCancellation",
        entityId: "customer-self-cancel",
        metadata: { route: "/api/appointments/cancel" },
      }
    );
    if (limited) return limited;

    const body = (await req.json().catch(() => ({}))) as {
      token?: string;
      reason?: string | null;
    };

    const token = typeof body.token === "string" ? body.token.trim() : "";
    const reason =
      typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : null;

    if (!token || token.length > 256) {
      return NextResponse.json(
        { error: "INVALID_CANCELLATION_TOKEN" },
        { status: 400 }
      );
    }

    const item = await cancelAppointmentByToken(token, reason);
    return NextResponse.json({ item });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

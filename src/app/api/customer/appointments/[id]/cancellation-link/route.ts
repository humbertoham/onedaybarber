import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/api-security";
import { createCancellationLinkForAppointment } from "@/lib/appointment-cancellation";
import { getAuthFromRequest } from "@/lib/auth";
import {
  assertAppointmentBelongsToUser,
  isCustomerAppointmentCancellable,
} from "@/lib/customer-account";
import { getSiteBaseUrl } from "@/lib/appointment-payments";
import { getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const limited = await enforceRateLimit(
    req,
    `customer-cancellation-link:${getClientIp(req)}`,
    { limit: 10, windowMs: 15 * 60 * 1000 },
    {
      entityType: "AppointmentCancellation",
      entityId: "customer-link-request",
      metadata: { route: "/api/customer/appointments/[id]/cancellation-link" },
    }
  );
  if (limited) return limited;

  const auth = await getAuthFromRequest(req);
  if (!auth?.sub) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const appointment = await assertAppointmentBelongsToUser(id, auth.sub);
  if (!appointment) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  if (!isCustomerAppointmentCancellable(appointment.status)) {
    return NextResponse.json(
      { error: "APPOINTMENT_NOT_CANCELLABLE" },
      { status: 409 }
    );
  }

  try {
    const link = await createCancellationLinkForAppointment(id, getSiteBaseUrl(req));
    return NextResponse.json(
      { url: link.url },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "APPOINTMENT_NOT_CANCELLABLE" },
      { status: 409 }
    );
  }
}

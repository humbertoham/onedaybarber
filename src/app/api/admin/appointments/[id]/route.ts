import { AppointmentStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { enforceAdminMutationRateLimit } from "@/lib/api-security";
import { BarbershopError, updateAppointmentStatus } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const actor = await getUserFromSession(req);
    const limited = await enforceAdminMutationRateLimit(
      req,
      actor?.id,
      "appointments:update-status"
    );
    if (limited) return limited;

    const { id } = await ctx.params;
    const body = (await req.json().catch(() => ({}))) as {
      status?: string;
      cancellationReason?: string | null;
    };

    if (!body.status || !(body.status in AppointmentStatus)) {
      throw new BarbershopError("INVALID_INPUT", "INVALID_STATUS");
    }

    const item = await updateAppointmentStatus(
      id,
      AppointmentStatus[body.status as keyof typeof AppointmentStatus],
      body.cancellationReason,
      { actorId: actor?.id ?? null }
    );
    return NextResponse.json({ item });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

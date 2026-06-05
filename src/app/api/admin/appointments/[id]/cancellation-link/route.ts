import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import {
  createCancellationLinkForAppointment,
} from "@/lib/appointment-cancellation";
import { getSiteBaseUrl } from "@/lib/appointment-payments";
import { logAdminAudit } from "@/lib/admin-audit";
import { enforceAdminMutationRateLimit } from "@/lib/api-security";
import { prisma } from "@/lib/prisma";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const actor = await getUserFromSession(req);
    const limited = await enforceAdminMutationRateLimit(
      req,
      actor?.id,
      "appointments:cancellation-link"
    );
    if (limited) return limited;

    const { id } = await ctx.params;
    const baseUrl = getSiteBaseUrl(req);
    const link = await createCancellationLinkForAppointment(id, baseUrl);

    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "CANCELLATION_LINK_CREATED",
      entityType: "Appointment",
      entityId: id,
    });

    return NextResponse.json(link);
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

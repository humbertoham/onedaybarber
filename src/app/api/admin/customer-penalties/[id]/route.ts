import { CustomerPenaltyStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { enforceAdminMutationRateLimit } from "@/lib/api-security";
import {
  BarbershopError,
  penaltyStatusSchema,
  updateCustomerPenaltyStatus,
} from "@/lib/barbershop";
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
      "customer-penalties:update"
    );
    if (limited) return limited;

    const { id } = await ctx.params;
    const body = penaltyStatusSchema.parse(await req.json());
    if (!(body.status in CustomerPenaltyStatus)) {
      throw new BarbershopError("INVALID_INPUT", "INVALID_PENALTY_STATUS");
    }
    const item = await updateCustomerPenaltyStatus(id, body.status, {
      actorId: actor?.id ?? null,
      resolutionNote: body.resolutionNote,
    });
    return NextResponse.json({ item });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

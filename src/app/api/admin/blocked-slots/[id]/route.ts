import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { logAdminAudit } from "@/lib/admin-audit";
import { enforceAdminMutationRateLimit } from "@/lib/api-security";
import { deleteBlockedSlot } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const actor = await getUserFromSession(req);
    const limited = await enforceAdminMutationRateLimit(
      req,
      actor?.id,
      "blocked-slots:delete"
    );
    if (limited) return limited;

    const { id } = await ctx.params;
    await deleteBlockedSlot(id);
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "BLOCKED_SLOT_DELETED",
      entityType: "BlockedSlot",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

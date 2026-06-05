import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { logAdminAudit } from "@/lib/admin-audit";
import { enforceAdminMutationRateLimit } from "@/lib/api-security";
import { createBlockedSlot, getBlockedSlots } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const url = new URL(req.url);
    const items = await getBlockedSlots({
      date: url.searchParams.get("date") ?? undefined,
      barberId: url.searchParams.get("barberId") ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const actor = await getUserFromSession(req);
    const limited = await enforceAdminMutationRateLimit(
      req,
      actor?.id,
      "blocked-slots:create"
    );
    if (limited) return limited;

    const body = await req.json();
    const item = await createBlockedSlot(body);
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "BLOCKED_SLOT_CREATED",
      entityType: "BlockedSlot",
      entityId: item.id,
      metadata: {
        barberId: item.barberId,
        blockDate: item.blockDate.toISOString().slice(0, 10),
        startTime: item.startTime,
        endTime: item.endTime,
      },
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

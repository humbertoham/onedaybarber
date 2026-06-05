import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { logAdminAudit } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";
import { serviceMutationSchema } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const actor = await getUserFromSession(req);
    const { id } = await ctx.params;
    const body = await req.json();
    const data = serviceMutationSchema.partial().parse(body);
    const item = await prisma.service.update({
      where: { id },
      data: {
        ...data,
        description: data.description ?? undefined,
      },
    });
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "SERVICE_UPDATED",
      entityType: "Service",
      entityId: id,
      metadata: data as Prisma.InputJsonValue,
    });
    return NextResponse.json({ item });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

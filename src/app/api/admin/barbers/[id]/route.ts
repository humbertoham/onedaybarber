import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { logAdminAudit } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";
import { BarbershopError, barberMutationSchema } from "@/lib/barbershop";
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
    const data = barberMutationSchema.partial().parse(body);
    const hasBio = Object.prototype.hasOwnProperty.call(body, "bio");
    const metadata = {
      ...data,
      ...(hasBio ? { bio: data.bio ?? null } : {}),
    } as Prisma.InputJsonValue;
    const item = await prisma.barber.update({
      where: { id },
      data: {
        ...data,
        bio: hasBio ? data.bio ?? null : undefined,
      },
    });
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "BARBER_UPDATED",
      entityType: "Barber",
      entityId: id,
      metadata,
    });
    return NextResponse.json({ item });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const actor = await getUserFromSession(req);
    const { id } = await ctx.params;
    const barber = await prisma.barber.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            appointments: true,
            blockedSlots: true,
          },
        },
      },
    });

    if (!barber) throw new BarbershopError("BARBER_NOT_FOUND");
    if (barber._count.appointments > 0) {
      throw new BarbershopError(
        "BARBER_HAS_APPOINTMENTS",
        "Este barbero ya tiene citas registradas. Desactívalo para conservar el historial."
      );
    }

    await prisma.barber.delete({ where: { id } });
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "BARBER_DELETED",
      entityType: "Barber",
      entityId: id,
      metadata: {
        name: barber.name,
        blockedSlotsDeleted: barber._count.blockedSlots,
      } as Prisma.InputJsonValue,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

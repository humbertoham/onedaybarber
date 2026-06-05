import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { logAdminAudit } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";
import { barberMutationSchema, getBarbers } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const items = await getBarbers();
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
    const data = barberMutationSchema.parse(await req.json());
    const item = await prisma.barber.create({
      data: {
        name: data.name,
        bio: data.bio ?? null,
        specialties: data.specialties,
        isActive: data.isActive ?? true,
      },
    });
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "BARBER_CREATED",
      entityType: "Barber",
      entityId: item.id,
      metadata: {
        name: item.name,
        isActive: item.isActive,
      },
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

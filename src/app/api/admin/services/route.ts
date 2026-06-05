import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/api/admin/_utils";
import { prisma } from "@/lib/prisma";
import { getServices, serviceMutationSchema } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const items = await getServices();
    return NextResponse.json({ items });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const data = serviceMutationSchema.parse(await req.json());
    const item = await prisma.service.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        durationMinutes: data.durationMinutes,
        priceCents: data.priceCents,
        isActive: data.isActive ?? true,
      },
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

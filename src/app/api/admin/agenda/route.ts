import { AppointmentStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/api/admin/_utils";
import { getAgendaData } from "@/lib/admin-schedule";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { getTodayInputValue } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const url = new URL(req.url);
    const statusParam = url.searchParams.get("status");
    const status =
      statusParam && statusParam in AppointmentStatus
        ? AppointmentStatus[statusParam as keyof typeof AppointmentStatus]
        : undefined;

    const agenda = await getAgendaData({
      date: url.searchParams.get("date") ?? getTodayInputValue(),
      barberId: url.searchParams.get("barberId") ?? undefined,
      status,
    });

    return NextResponse.json(agenda);
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

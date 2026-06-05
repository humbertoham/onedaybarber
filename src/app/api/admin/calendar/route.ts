import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/api/admin/_utils";
import { getWeeklyCalendarData } from "@/lib/admin-schedule";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { getTodayInputValue } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const url = new URL(req.url);
    const weekStart = url.searchParams.get("weekStart") ?? getTodayInputValue();
    const data = await getWeeklyCalendarData({
      weekStart,
      barberId: url.searchParams.get("barberId") ?? undefined,
    });

    return NextResponse.json(data);
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/api/admin/_utils";
import { getOperationalDashboardStats } from "@/lib/admin-analytics";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const url = new URL(req.url);
    const date = url.searchParams.get("date") ?? undefined;
    const stats = await getOperationalDashboardStats(date);
    return NextResponse.json(stats);
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/api/admin/_utils";
import { getAnalyticsReport, parseAnalyticsFilters } from "@/lib/admin-analytics";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const filters = parseAnalyticsFilters(new URL(req.url).searchParams);
    const report = await getAnalyticsReport(filters);
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

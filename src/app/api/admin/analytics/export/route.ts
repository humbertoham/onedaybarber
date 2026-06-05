import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { logAdminAudit } from "@/lib/admin-audit";
import {
  analyticsAppointmentsToCsv,
  getAnalyticsAppointments,
  parseAnalyticsFilters,
} from "@/lib/admin-analytics";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const filters = parseAnalyticsFilters(new URL(req.url).searchParams);
    const appointments = await getAnalyticsAppointments(filters);
    const csv = analyticsAppointmentsToCsv(appointments);
    const actor = await getUserFromSession(req);

    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "EXPORT_ANALYTICS_CSV",
      entityType: "Analytics",
      entityId: `${filters.dateFrom}:${filters.dateTo}`,
      metadata: {
        rowCount: appointments.length,
        barberId: filters.barberId ?? null,
        serviceId: filters.serviceId ?? null,
        paymentMethod: filters.paymentMethod ?? null,
        status: filters.status ?? null,
      },
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="one-day-analytics-${filters.dateFrom}-${filters.dateTo}.csv"`,
      },
    });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

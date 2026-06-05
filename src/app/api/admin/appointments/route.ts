import {
  AppointmentPaymentMethod,
  AppointmentPaymentStatus,
  AppointmentStatus,
} from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getUserFromSession, requireAdmin } from "@/app/api/admin/_utils";
import { enforceAdminMutationRateLimit } from "@/lib/api-security";
import { createAppointment, getAppointments } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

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
    const paymentMethodParam = url.searchParams.get("paymentMethod");
    const paymentMethod =
      paymentMethodParam && paymentMethodParam in AppointmentPaymentMethod
        ? AppointmentPaymentMethod[
            paymentMethodParam as keyof typeof AppointmentPaymentMethod
          ]
        : undefined;
    const paymentStatusParam = url.searchParams.get("paymentStatus");
    const paymentStatus =
      paymentStatusParam && paymentStatusParam in AppointmentPaymentStatus
        ? AppointmentPaymentStatus[
            paymentStatusParam as keyof typeof AppointmentPaymentStatus
          ]
        : undefined;
    const items = await getAppointments({
      date: url.searchParams.get("date") ?? undefined,
      dateFrom: url.searchParams.get("dateFrom") ?? undefined,
      dateTo: url.searchParams.get("dateTo") ?? undefined,
      barberId: url.searchParams.get("barberId") ?? undefined,
      status,
      paymentMethod,
      paymentStatus,
      search: url.searchParams.get("search") ?? undefined,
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
      "appointments:create"
    );
    if (limited) return limited;

    const body = await req.json();
    const item = await createAppointment(body);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

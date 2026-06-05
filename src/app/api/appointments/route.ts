import { NextResponse } from "next/server";
import { AppointmentPaymentMethod } from "@prisma/client";
import { enforceRateLimit, hasFilledHoneypot } from "@/lib/api-security";
import { buildCancellationUrl } from "@/lib/appointment-cancellation";
import { getAuthFromRequest } from "@/lib/auth";
import { createAppointment } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";
import { normalizeEmail, normalizePhone } from "@/lib/customer-identity";
import { getClientIp } from "@/lib/rate-limit";
import {
  createMercadoPagoAppointmentPreference,
  getSiteBaseUrl,
} from "@/lib/appointment-payments";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const rawBody = await req.json().catch(() => ({}));
    const { userId: _ignoredUserId, ...body } =
      rawBody && typeof rawBody === "object" ? (rawBody as Record<string, unknown>) : {};
    if (hasFilledHoneypot(body)) {
      return NextResponse.json(
        { ok: false, error: "INVALID_INPUT" },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (body?.acceptedPolicy !== true) {
      return NextResponse.json(
        { error: "POLICY_NOT_ACCEPTED" },
        { status: 400 }
      );
    }

    const customer =
      body.customer && typeof body.customer === "object"
        ? (body.customer as Record<string, unknown>)
        : {};
    const phone = normalizePhone(
      typeof customer.phone === "string" ? customer.phone : ""
    );
    const email = normalizeEmail(
      typeof customer.email === "string" ? customer.email : ""
    );
    const limited = await enforceRateLimit(
      req,
      `booking:${getClientIp(req)}:${phone || "no-phone"}:${email || "no-email"}`,
      { limit: 5, windowMs: 15 * 60 * 1000 },
      {
        action: "BOOKING_BLOCKED_RATE_LIMIT",
        entityType: "Appointment",
        entityId: "booking",
        metadata: {
          route: "/api/appointments",
          hasPhone: Boolean(phone),
          hasEmail: Boolean(email),
        },
      }
    );
    if (limited) return limited;

    const auth = await getAuthFromRequest(req);
    const item = await createAppointment({
      serviceId: body.serviceId,
      barberId: body.barberId,
      date: body.date,
      time: body.time,
      paymentMethod: body.paymentMethod,
      acceptedPolicy: body.acceptedPolicy,
      customer: body.customer,
      notes: body.notes,
      userId: auth?.sub ?? null,
    } as Parameters<typeof createAppointment>[0]);
    const baseUrl = getSiteBaseUrl(req);
    const cancellationUrl = item.cancellationToken
      ? buildCancellationUrl(baseUrl, item.cancellationToken)
      : undefined;
    const itemWithLinks = { ...item, cancellationUrl };

    if (item.paymentMethod === AppointmentPaymentMethod.MERCADO_PAGO) {
      const checkout = await createMercadoPagoAppointmentPreference(item.id, req);
      return NextResponse.json(
        {
          item: itemWithLinks,
          checkoutUrl: checkout.checkoutUrl,
          paymentId: checkout.paymentId,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ item: itemWithLinks }, { status: 201 });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

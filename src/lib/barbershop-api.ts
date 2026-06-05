import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { BarbershopError } from "@/lib/barbershop";
import { AppointmentCancellationError } from "@/lib/appointment-cancellation";
import { AppointmentPaymentError } from "@/lib/appointment-payments";

const statusByCode: Record<BarbershopError["code"], number> = {
  INVALID_INPUT: 400,
  BARBER_NOT_FOUND: 404,
  BARBER_HAS_APPOINTMENTS: 409,
  SERVICE_NOT_FOUND: 404,
  OUTSIDE_BUSINESS_HOURS: 400,
  PAST_APPOINTMENT: 400,
  SLOT_UNAVAILABLE: 409,
  DUPLICATE_APPOINTMENT: 409,
  BLOCKED_SLOT_CONFLICT: 409,
  CUSTOMER_LOCKED: 423,
  APPOINTMENT_NOT_FOUND: 404,
  BLOCKED_SLOT_NOT_FOUND: 404,
  PENALTY_NOT_FOUND: 404,
};

const paymentStatusByCode: Record<AppointmentPaymentError["code"], number> = {
  PAYMENT_CONFIG_MISSING: 500,
  PAYMENT_BASE_URL_INVALID: 500,
  PAYMENT_PROVIDER_ERROR: 502,
};

const paymentMessageByCode: Record<AppointmentPaymentError["code"], string> = {
  PAYMENT_CONFIG_MISSING:
    "Mercado Pago no está configurado para recibir pagos en línea.",
  PAYMENT_BASE_URL_INVALID:
    "La URL pública del sitio no está configurada correctamente.",
  PAYMENT_PROVIDER_ERROR:
    "Mercado Pago no pudo iniciar el checkout. No se hizo ningún cargo.",
};

const cancellationStatusByCode: Record<AppointmentCancellationError["code"], number> = {
  INVALID_CANCELLATION_TOKEN: 404,
  CANCELLATION_TOKEN_EXPIRED: 410,
  APPOINTMENT_NOT_CANCELLABLE: 409,
  APPOINTMENT_IN_PAST: 409,
  CANCELLATION_DEADLINE_PASSED: 409,
};

export function barbershopErrorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "INVALID_INPUT", issues: error.issues },
      { status: 400 }
    );
  }

  if (error instanceof BarbershopError) {
    return NextResponse.json(
      { error: error.code, message: error.message },
      { status: statusByCode[error.code] }
    );
  }

  if (error instanceof AppointmentPaymentError) {
    return NextResponse.json(
      { error: error.code, message: paymentMessageByCode[error.code] },
      { status: paymentStatusByCode[error.code] }
    );
  }

  if (error instanceof AppointmentCancellationError) {
    return NextResponse.json(
      { error: error.code, message: error.message },
      { status: cancellationStatusByCode[error.code] }
    );
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  ) {
    return NextResponse.json(
      { error: "SLOT_UNAVAILABLE", message: "SLOT_UNAVAILABLE" },
      { status: 409 }
    );
  }

  console.error("BARBERSHOP_API_ERROR", error);
  return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
}

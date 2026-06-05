import { randomUUID } from "node:crypto";
import {
  AppointmentPaymentStatus,
  AppointmentStatus,
  Prisma,
} from "@prisma/client";
import { MercadoPagoConfig, Preference } from "mercadopago";
import { prisma } from "@/lib/prisma";
import { logAdminAudit } from "@/lib/admin-audit";
import { BarbershopError } from "@/lib/barbershop";
import {
  EnvValidationError,
  assertMercadoPagoRuntimeEnv,
  getMercadoPagoAccessToken,
} from "@/lib/env-validation";
import { findOverlappingActiveAppointment } from "@/lib/scheduling";

type AppointmentForPayment = Prisma.AppointmentGetPayload<{
  include: {
    customer: true;
    barber: true;
    service: true;
  };
}>;

type AppointmentPaymentRecord = Prisma.AppointmentPaymentGetPayload<object>;

export class AppointmentPaymentError extends Error {
  constructor(
    public code:
      | "PAYMENT_CONFIG_MISSING"
      | "PAYMENT_BASE_URL_INVALID"
      | "PAYMENT_PROVIDER_ERROR",
    message: string = code
  ) {
    super(message);
  }
}

export function getSiteBaseUrl(req: Request) {
  const env =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.APP_BASE_URL?.trim() ||
    "";
  const forwarded = req.headers.get("x-forwarded-origin")?.trim() || "";
  const origin = req.headers.get("origin")?.trim() || "";
  let fromReq = "";
  try {
    fromReq = new URL(req.url).origin;
  } catch {
    fromReq = "";
  }

  const baseUrl = env || forwarded || origin || fromReq;
  if (!baseUrl) {
    throw new AppointmentPaymentError("PAYMENT_BASE_URL_INVALID");
  }

  const isLocal = /localhost|127\.0\.0\.1/i.test(baseUrl);
  if (process.env.NODE_ENV === "production" && !baseUrl.startsWith("https://") && !isLocal) {
    throw new AppointmentPaymentError(
      "PAYMENT_BASE_URL_INVALID",
      "PUBLIC_HTTPS_BASE_URL_REQUIRED"
    );
  }

  return baseUrl.replace(/\/$/, "");
}

export function mapMercadoPagoAppointmentStatus(status?: string) {
  switch ((status || "").toLowerCase()) {
    case "approved":
      return AppointmentPaymentStatus.PAID;
    case "refunded":
      return AppointmentPaymentStatus.REFUNDED;
    case "expired":
      return AppointmentPaymentStatus.EXPIRED;
    case "rejected":
    case "cancelled":
    case "canceled":
    case "charged_back":
      return AppointmentPaymentStatus.FAILED;
    default:
      return AppointmentPaymentStatus.PENDING;
  }
}

function mxnFromCents(cents: number) {
  return Math.round(cents) / 100;
}

export function buildAppointmentPreferenceBody({
  appointment,
  payment,
  baseUrl,
}: {
  appointment: AppointmentForPayment;
  payment: AppointmentPaymentRecord;
  baseUrl: string;
}) {
  const externalReference =
    payment.providerExternalReference ||
    `appointment|${appointment.id}|${payment.id}`;

  return {
    items: [
      {
        id: appointment.service.id,
        title: `ONE DAY Barbería - ${appointment.service.name}`,
        quantity: 1,
        unit_price: mxnFromCents(appointment.service.priceCents),
        currency_id: "MXN",
        description: `${appointment.appointmentDate.toISOString().slice(0, 10)} ${appointment.startTime}`,
      },
    ],
    payer: {
      name: appointment.customer.fullName,
      email: appointment.customer.email || undefined,
      phone: {
        number: appointment.customer.phone,
      },
    },
    back_urls: {
      success: `${baseUrl}/reservar/exito?cita=${appointment.id}`,
      failure: `${baseUrl}/reservar/error?cita=${appointment.id}`,
      pending: `${baseUrl}/reservar/pago-pendiente?cita=${appointment.id}`,
    },
    notification_url: `${baseUrl}/api/webhooks/mercadopago`,
    external_reference: externalReference,
    metadata: {
      flow: "barbershop_appointment",
      appointmentId: appointment.id,
      appointmentPaymentId: payment.id,
      serviceId: appointment.service.id,
      barberId: appointment.barber.id,
      appointmentDate: appointment.appointmentDate.toISOString().slice(0, 10),
      startTime: appointment.startTime,
      endTime: appointment.endTime,
    },
    auto_return: "approved",
  };
}

export async function createMercadoPagoAppointmentPreference(
  appointmentId: string,
  req: Request
) {
  try {
    assertMercadoPagoRuntimeEnv(process.env, {
      requireWebhookSecret: process.env.NODE_ENV === "production",
    });
  } catch (error) {
    if (error instanceof EnvValidationError) {
      console.error("MERCADO_PAGO_ENV_INVALID", {
        missing: error.result.missing,
        errors: error.result.errors,
      });
    }
    throw new AppointmentPaymentError("PAYMENT_CONFIG_MISSING");
  }
  const accessToken = getMercadoPagoAccessToken();

  const baseUrl = getSiteBaseUrl(req);
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      customer: true,
      barber: true,
      service: true,
    },
  });

  if (!appointment) throw new BarbershopError("APPOINTMENT_NOT_FOUND");
  if (
    appointment.status !== AppointmentStatus.PENDING_PAYMENT ||
    appointment.paymentStatus !== AppointmentPaymentStatus.PENDING
  ) {
    throw new BarbershopError("INVALID_INPUT", "APPOINTMENT_NOT_PENDING_PAYMENT");
  }

  const paymentId = randomUUID();
  const externalReference = `appointment|${appointment.id}|${paymentId}`;
  const payment = await prisma.appointmentPayment.create({
    data: {
      id: paymentId,
      appointmentId: appointment.id,
      provider: "MERCADO_PAGO",
      providerExternalReference: externalReference,
      amountCents: appointment.service.priceCents,
      currency: "MXN",
      status: AppointmentPaymentStatus.PENDING,
    },
  });

  const client = new MercadoPagoConfig({ accessToken });
  const preference = new Preference(client);
  const body = buildAppointmentPreferenceBody({
    appointment,
    payment,
    baseUrl,
  });

  try {
    const pref = await preference.create({ body });
    const checkoutUrl =
      typeof pref?.init_point === "string" && pref.init_point
        ? pref.init_point
        : typeof pref?.sandbox_init_point === "string"
          ? pref.sandbox_init_point
          : "";

    if (!checkoutUrl) {
      throw new AppointmentPaymentError(
        "PAYMENT_PROVIDER_ERROR",
        "MERCADO_PAGO_WITHOUT_CHECKOUT_URL"
      );
    }

    await prisma.appointmentPayment.update({
      where: { id: payment.id },
      data: {
        providerPreferenceId: pref?.id ?? null,
        checkoutUrl,
        rawPayload: pref as unknown as Prisma.InputJsonValue,
      },
    });

    return { checkoutUrl, paymentId: payment.id, preferenceId: pref?.id ?? null };
  } catch (error) {
    await prisma.$transaction(async (tx) => {
      await tx.appointmentPayment.update({
        where: { id: payment.id },
        data: {
          status: AppointmentPaymentStatus.FAILED,
          rawPayload:
            error instanceof Error
              ? { error: error.message }
              : { error: String(error) },
        },
      });
      await tx.appointment.update({
        where: { id: appointment.id },
        data: {
          status: AppointmentStatus.CANCELLED,
          paymentStatus: AppointmentPaymentStatus.FAILED,
          cancelledAt: new Date(),
          cancelledBy: "SYSTEM",
          cancellationReason: "No se pudo crear la preferencia de Mercado Pago.",
        },
      });
    });

    if (error instanceof AppointmentPaymentError) throw error;
    console.error("MERCADO_PAGO_APPOINTMENT_PREFERENCE_ERROR", {
      appointmentId: appointment.id,
      paymentId: payment.id,
      error: error instanceof Error ? error.message : String(error),
    });
    throw new AppointmentPaymentError("PAYMENT_PROVIDER_ERROR");
  }
}

export async function syncAppointmentPaymentFromMercadoPago(mp: any) {
  const providerPaymentId = mp?.id?.toString();
  const providerPreferenceId = mp?.preference_id?.toString();
  const externalReference = mp?.external_reference?.toString();
  const [, appointmentIdFromRef, paymentIdFromRef] =
    externalReference?.split("|") ?? [];

  if (!providerPaymentId && !providerPreferenceId && !externalReference) {
    return false;
  }

  const local = await prisma.appointmentPayment.findFirst({
    where: {
      OR: [
        providerPaymentId ? { providerPaymentId } : undefined,
        providerPreferenceId ? { providerPreferenceId } : undefined,
        externalReference ? { providerExternalReference: externalReference } : undefined,
        paymentIdFromRef ? { id: paymentIdFromRef } : undefined,
        appointmentIdFromRef ? { appointmentId: appointmentIdFromRef } : undefined,
      ].filter(Boolean) as Prisma.AppointmentPaymentWhereInput[],
    },
    include: { appointment: true },
  });

  if (!local) return false;

  const nextStatus = mapMercadoPagoAppointmentStatus(mp?.status);

  await prisma.$transaction(async (tx) => {
    await tx.appointmentPayment.update({
      where: { id: local.id },
      data: {
        providerPaymentId: providerPaymentId ?? local.providerPaymentId,
        providerPreferenceId: providerPreferenceId ?? local.providerPreferenceId,
        providerExternalReference: externalReference ?? local.providerExternalReference,
        status: nextStatus,
        rawPayload: mp as unknown as Prisma.InputJsonValue,
      },
    });

    const current = await tx.appointment.findUnique({
      where: { id: local.appointmentId },
      select: {
        status: true,
        barberId: true,
        appointmentDate: true,
        startTime: true,
        endTime: true,
      },
    });
    if (!current) return;

    if (nextStatus === AppointmentPaymentStatus.PAID) {
      // Phase 8 — late-webhook safety:
      // The local sweep `expireOldPendingPaymentAppointments` may have flipped
      // this appointment to CANCELLED/EXPIRED before the webhook arrived. If
      // we blindly re-confirm it, we may double-book the chair against another
      // customer that grabbed the freed slot. Re-check overlap excluding the
      // current appointment id; if the slot is taken we leave the appointment
      // CANCELLED, mark the payment for admin review, and audit the event.
      const wasExpired =
        current.status === AppointmentStatus.CANCELLED &&
        local.appointment.paymentStatus === AppointmentPaymentStatus.EXPIRED;

      if (wasExpired) {
        const conflict = await findOverlappingActiveAppointment(tx, {
          barberId: current.barberId,
          appointmentDate: current.appointmentDate,
          startTime: current.startTime,
          endTime: current.endTime,
          ignoreAppointmentId: local.appointmentId,
        });

        if (conflict) {
          // Slot is taken by another active booking. Do not restore.
          // Operations needs to refund or compensate manually.
          await logAdminAudit(tx, {
            actorId: null,
            action: "APPOINTMENT_STATUS_UPDATED",
            entityType: "Appointment",
            entityId: local.appointmentId,
            metadata: {
              reason: "LATE_PAYMENT_REQUIRES_REVIEW",
              providerPaymentId,
              conflictingAppointmentId: conflict.id,
            },
          });
          // Keep payment row marked PAID so accounting reflects reality;
          // appointment stays CANCELLED.
          return;
        }
      }

      await tx.appointment.update({
        where: { id: local.appointmentId },
        data: {
          status: AppointmentStatus.CONFIRMED,
          paymentStatus: AppointmentPaymentStatus.PAID,
          cancelledAt: null,
          cancellationReason: null,
        },
      });
      return;
    }

    if (
      nextStatus === AppointmentPaymentStatus.FAILED ||
      nextStatus === AppointmentPaymentStatus.EXPIRED
    ) {
      await tx.appointment.update({
        where: { id: local.appointmentId },
        data: {
          status:
            current.status === AppointmentStatus.COMPLETED
              ? current.status
              : AppointmentStatus.CANCELLED,
          paymentStatus: nextStatus,
          cancelledAt: new Date(),
          cancelledBy: "SYSTEM",
          cancellationReason:
            nextStatus === AppointmentPaymentStatus.EXPIRED
              ? "Pago en linea expirado."
              : "Pago en linea rechazado o cancelado.",
        },
      });
      return;
    }

    if (nextStatus === AppointmentPaymentStatus.REFUNDED) {
      await tx.appointment.update({
        where: { id: local.appointmentId },
        data: {
          status:
            current.status === AppointmentStatus.COMPLETED
              ? current.status
              : AppointmentStatus.CANCELLED,
          paymentStatus: AppointmentPaymentStatus.REFUNDED,
          cancelledAt:
            current.status === AppointmentStatus.COMPLETED ? undefined : new Date(),
          cancelledBy:
            current.status === AppointmentStatus.COMPLETED ? undefined : "SYSTEM",
          cancellationReason:
            current.status === AppointmentStatus.COMPLETED
              ? undefined
              : "Pago reembolsado en Mercado Pago.",
        },
      });
      return;
    }

    await tx.appointment.update({
      where: { id: local.appointmentId },
      data: {
        paymentStatus: AppointmentPaymentStatus.PENDING,
      },
    });
  });

  return true;
}

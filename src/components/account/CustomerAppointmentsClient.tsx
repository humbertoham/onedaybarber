"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  FiAlertCircle,
  FiCalendar,
  FiClock,
  FiCreditCard,
  FiRefreshCw,
  FiScissors,
} from "react-icons/fi";
import { cn } from "@/lib/utils";
import type {
  AppointmentStatus,
  CustomerPenaltyStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/lib/types";

export type CustomerAppointmentItem = {
  id: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  notes?: string | null;
  cancellationDeadlineAt?: string | null;
  hasCancellationToken: boolean;
  service: {
    id: string;
    name: string;
    durationMinutes: number;
    priceCents: number;
  };
  barber: {
    id: string;
    name: string;
  };
  customer: {
    fullName: string;
    phone: string;
    email?: string | null;
  };
  penalties: Array<{
    id: string;
    status: CustomerPenaltyStatus;
    amountCents: number;
  }>;
};

const statusLabel: Record<AppointmentStatus, string> = {
  PENDING: "Pendiente",
  PENDING_PAYMENT: "Pago pendiente",
  CONFIRMED: "Confirmada",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  NO_SHOW: "No asistio",
};

const paymentLabel: Record<PaymentStatus, string> = {
  UNPAID: "Sin pagar",
  PENDING: "Pendiente",
  PAID: "Pagado",
  FAILED: "Fallido",
  EXPIRED: "Expirado",
  REFUNDED: "Reembolsado",
};

const methodLabel: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  MERCADO_PAGO: "Mercado Pago",
};

function money(cents: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(cents / 100);
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("es-MX", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function isUpcoming(item: CustomerAppointmentItem) {
  return new Date(`${item.appointmentDate}T${item.startTime}:00`).getTime() >= Date.now();
}

function canRequestCancellation(item: CustomerAppointmentItem) {
  return (
    isUpcoming(item) &&
    (item.status === "PENDING" ||
      item.status === "PENDING_PAYMENT" ||
      item.status === "CONFIRMED")
  );
}

export function CustomerAppointmentsClient({
  appointments,
}: {
  appointments: CustomerAppointmentItem[];
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const groups = useMemo(() => {
    const upcoming: CustomerAppointmentItem[] = [];
    const past: CustomerAppointmentItem[] = [];
    for (const appointment of appointments) {
      if (isUpcoming(appointment) && appointment.status !== "CANCELLED") {
        upcoming.push(appointment);
      } else {
        past.push(appointment);
      }
    }
    return { upcoming, past };
  }, [appointments]);

  async function openCancellationLink(appointmentId: string) {
    setLoadingId(appointmentId);
    setError(null);
    try {
      const res = await fetch(
        `/api/customer/appointments/${encodeURIComponent(appointmentId)}/cancellation-link`,
        { method: "POST", credentials: "include" }
      );
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !data?.url) {
        throw new Error(
          data?.error === "APPOINTMENT_NOT_CANCELLABLE"
            ? "Esta cita ya no puede cancelarse desde el portal."
            : "No se pudo generar el link de cancelación."
        );
      }
      window.location.assign(data.url);
    } catch (err: any) {
      setError(err?.message ?? "No se pudo generar el link de cancelación.");
    } finally {
      setLoadingId(null);
    }
  }

  if (appointments.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-8 text-center shadow-[0_20px_50px_-35px_rgba(23,23,23,0.35)]">
        <FiCalendar className="mx-auto h-9 w-9 text-brand-dark" aria-hidden />
        <h2 className="mt-4 font-display text-2xl font-bold text-neutral-950">
          Aun no tienes citas registradas.
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-neutral-600">
          Cuando reserves con tu cuenta, tus citas apareceran aqui para que las
          puedas revisar o cancelar con anticipacion.
        </p>
        <Link href="/reservar" className="btn-primary mt-6 rounded-full px-6">
          Reservar cita
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          <FiAlertCircle className="mt-0.5 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}
      <AppointmentGroup
        title="Proximas citas"
        items={groups.upcoming}
        loadingId={loadingId}
        onCancel={openCancellationLink}
      />
      <AppointmentGroup
        title="Historial"
        items={groups.past}
        loadingId={loadingId}
        onCancel={openCancellationLink}
        muted
      />
    </div>
  );
}

function AppointmentGroup({
  title,
  items,
  loadingId,
  onCancel,
  muted,
}: {
  title: string;
  items: CustomerAppointmentItem[];
  loadingId: string | null;
  onCancel: (appointmentId: string) => void;
  muted?: boolean;
}) {
  return (
    <section>
      <h2 className="font-display text-2xl font-bold text-neutral-950">{title}</h2>
      <div className="mt-4 grid gap-4">
        {items.length ? (
          items.map((item) => (
            <article
              key={item.id}
              className={cn(
                "rounded-3xl border border-stone-200 bg-white p-5 shadow-[0_20px_50px_-35px_rgba(23,23,23,0.35)]",
                muted && "opacity-85"
              )}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={item.status === "CONFIRMED" ? "green" : "neutral"}>
                      {statusLabel[item.status]}
                    </Badge>
                    <Badge tone={item.paymentStatus === "PAID" ? "green" : "brand"}>
                      {paymentLabel[item.paymentStatus]}
                    </Badge>
                    {item.penalties.some((penalty) => penalty.status === "PENDING") && (
                      <Badge tone="red">Situacion pendiente</Badge>
                    )}
                  </div>
                  <h3 className="mt-3 font-display text-xl font-bold text-neutral-950">
                    {item.service.name}
                  </h3>
                  <div className="mt-2 grid gap-1 text-sm leading-6 text-neutral-600">
                    <p className="inline-flex items-center gap-2">
                      <FiCalendar aria-hidden /> {formatDate(item.appointmentDate)}
                    </p>
                    <p className="inline-flex items-center gap-2">
                      <FiClock aria-hidden /> {item.startTime} - {item.endTime}
                    </p>
                    <p className="inline-flex items-center gap-2">
                      <FiScissors aria-hidden /> Barbero: {item.barber.name}
                    </p>
                    <p className="inline-flex items-center gap-2">
                      <FiCreditCard aria-hidden /> {methodLabel[item.paymentMethod]} -{" "}
                      {money(item.service.priceCents)}
                    </p>
                  </div>
                  {item.paymentMethod === "MERCADO_PAGO" && item.status === "CANCELLED" && (
                    <p className="mt-3 max-w-2xl rounded-2xl border border-brand/20 bg-brand-soft/40 p-3 text-xs leading-5 text-neutral-600">
                      Si pagaste en linea, el equipo de ONE DAY revisara si aplica
                      algun reembolso y se pondra en contacto contigo.
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:min-w-56">
                  {canRequestCancellation(item) && (
                    <button
                      type="button"
                      onClick={() => onCancel(item.id)}
                      disabled={loadingId === item.id}
                      className="btn-outline rounded-full"
                    >
                      {loadingId === item.id ? (
                        <>
                          <FiRefreshCw className="animate-spin" aria-hidden />
                          Generando...
                        </>
                      ) : (
                        "Cancelar cita"
                      )}
                    </button>
                  )}
                  <Link href="/reservar" className="btn-primary rounded-full">
                    Reservar otra cita
                  </Link>
                </div>
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-cream/40 p-6 text-center text-sm font-bold text-neutral-600">
            No hay citas en esta seccion.
          </div>
        )}
      </div>
    </section>
  );
}

function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "brand" | "green" | "red";
}) {
  const classes = {
    neutral: "border-stone-200 bg-stone-50 text-neutral-700",
    brand: "border-brand/25 bg-brand/10 text-brand-dark",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
    red: "border-red-200 bg-red-50 text-red-700",
  };
  return (
    <span
      className={cn(
        "inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide",
        classes[tone]
      )}
    >
      {children}
    </span>
  );
}

export default CustomerAppointmentsClient;

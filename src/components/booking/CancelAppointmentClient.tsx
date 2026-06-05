"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import {
  FiAlertCircle,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiRefreshCw,
  FiScissors,
  FiUser,
} from "react-icons/fi";
import type { Appointment } from "@/lib/types";

export function CancelAppointmentClient({
  token,
  appointment,
  paidOnline,
}: {
  token: string;
  appointment: Appointment;
  paidOnline: boolean;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/appointments/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, reason }),
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(
          payload?.error === "CANCELLATION_DEADLINE_PASSED"
            ? "Tu cita está muy próxima y ya no se puede cancelar automáticamente."
            : "No se pudo cancelar la cita."
        );
      }

      setDone(true);
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Error al cancelar.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white p-8 text-center shadow-[0_22px_50px_-32px_rgba(5,150,105,0.4)]">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_18px_36px_-18px_rgba(5,150,105,0.7)]">
          <FiCheckCircle className="h-7 w-7" aria-hidden />
        </div>
        <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-700">
          Cita cancelada
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">
          Tu horario quedó liberado
        </h2>
        <p className="mt-3 mx-auto max-w-md leading-7 text-neutral-600">
          Gracias por avisarnos con anticipación. Cuando quieras, puedes
          reagendar en un par de toques.
        </p>
        {paidOnline && (
          <p className="mt-4 mx-auto max-w-lg rounded-2xl bg-white p-4 text-sm leading-6 text-neutral-600 ring-1 ring-stone-200">
            Tu pago será revisado por administración. Si aplica algún reembolso,
            ONE DAY Barbería se pondrá en contacto contigo.
          </p>
        )}
        <Link href="/reservar" className="btn-primary mt-6 rounded-full px-6">
          Reagendar
        </Link>
      </div>
    );
  }

  const Row = ({
    icon,
    label,
    value,
  }: {
    icon: React.ReactNode;
    label: string;
    value: string;
  }) => (
    <div className="flex items-center justify-between gap-3 border-b border-stone-100 py-2.5 text-sm last:border-0">
      <span className="inline-flex items-center gap-2 text-neutral-500">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-cream text-brand-dark">
          {icon}
        </span>
        {label}
      </span>
      <span className="font-bold text-neutral-950">{value}</span>
    </div>
  );

  return (
    <form
      onSubmit={submit}
      className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.3)] sm:p-8"
    >
      <span className="kicker">Confirmar cancelación</span>
      <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">
        Vas a cancelar tu cita
      </h2>
      <p className="mt-3 leading-7 text-neutral-600">
        Confirma que deseas liberar el horario. Esta acción no se puede deshacer.
      </p>

      <dl className="mt-5 rounded-2xl border border-stone-100 bg-cream/40 p-4">
        <Row
          icon={<FiScissors aria-hidden />}
          label="Servicio"
          value={appointment.service.name}
        />
        <Row
          icon={<FiUser aria-hidden />}
          label="Barbero"
          value={appointment.barber.name}
        />
        <Row
          icon={<FiCalendar aria-hidden />}
          label="Fecha"
          value={appointment.appointmentDate.slice(0, 10)}
        />
        <Row
          icon={<FiClock aria-hidden />}
          label="Hora"
          value={`${appointment.startTime} – ${appointment.endTime}`}
        />
      </dl>

      <label className="mt-5 grid gap-2 text-sm">
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
          Motivo (opcional)
        </span>
        <textarea
          className="input min-h-28"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Cuéntanos si quieres dejar una nota."
        />
      </label>
      {error && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          <FiAlertCircle aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <button className="btn-danger rounded-full px-6" disabled={submitting}>
          {submitting ? (
            <>
              <FiRefreshCw className="animate-spin" aria-hidden />
              Cancelando…
            </>
          ) : (
            "Cancelar cita"
          )}
        </button>
        <Link href="/contacto" className="btn-outline rounded-full px-6">
          Mejor contactar
        </Link>
      </div>
    </form>
  );
}

export default CancelAppointmentClient;

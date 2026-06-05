"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiAlertTriangle,
  FiCalendar,
  FiCoffee,
  FiInfo,
  FiUser,
} from "react-icons/fi";
import type { Appointment, AppointmentStatus, Barber, BlockedSlot } from "@/lib/types";
import { cn, getTodayInputValue } from "@/lib/utils";
import AdminWhatsAppActions from "@/components/admin/AdminWhatsAppActions";
import AppointmentDetailModal from "@/components/admin/AppointmentDetailModal";
import WalkInBlockForm from "@/components/admin/WalkInBlockForm";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";

type AgendaResponse = {
  date: string;
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
};

type ListResponse<T> = { items: T[] };
type StatusConfirmation = {
  appointment: Appointment;
  nextStatus: AppointmentStatus;
  title: string;
  description: string;
  confirmLabel: string;
  destructive: boolean;
};

const statuses: Array<{ value: AppointmentStatus; label: string }> = [
  { value: "PENDING", label: "Pendiente" },
  { value: "PENDING_PAYMENT", label: "Pago pendiente" },
  { value: "CONFIRMED", label: "Confirmada" },
  { value: "COMPLETED", label: "Completada" },
  { value: "CANCELLED", label: "Cancelada" },
  { value: "NO_SHOW", label: "No-show" },
];

const statusTone: Record<AppointmentStatus, StatusTone> = {
  PENDING: "warning",
  PENDING_PAYMENT: "info",
  CONFIRMED: "success",
  COMPLETED: "neutral",
  CANCELLED: "danger",
  NO_SHOW: "danger",
};

const statusLabels: Record<AppointmentStatus, string> = {
  PENDING: "Pendiente",
  PENDING_PAYMENT: "Pago pendiente",
  CONFIRMED: "Confirmada",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  NO_SHOW: "No-show",
};

const allowedTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED", "NO_SHOW"],
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

function timeToMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatPrettyDate(value: string) {
  try {
    return new Date(`${value}T00:00:00.000Z`).toLocaleDateString("es-MX", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return value;
  }
}

async function readApiError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
  return data?.message ?? data?.error ?? fallback;
}

export function AdminAgendaClient({ initialDate = getTodayInputValue() }: { initialDate?: string }) {
  const [date, setDate] = useState(initialDate);
  const [barberId, setBarberId] = useState("");
  const [status, setStatus] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlot[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [statusConfirmation, setStatusConfirmation] = useState<StatusConfirmation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      query.set("date", date);
      if (barberId) query.set("barberId", barberId);
      if (status) query.set("status", status);

      const [agendaRes, barbersRes] = await Promise.all([
        fetch(`/api/admin/agenda?${query.toString()}`, { cache: "no-store" }),
        fetch("/api/admin/barbers", { cache: "no-store" }),
      ]);

      if (!agendaRes.ok) throw new Error(await readApiError(agendaRes, "No se pudo cargar la agenda."));
      if (!barbersRes.ok) throw new Error(await readApiError(barbersRes, "No se pudieron cargar los barberos."));

      const agenda = (await agendaRes.json()) as AgendaResponse;
      const barberData = (await barbersRes.json()) as ListResponse<Barber>;
      setAppointments(agenda.appointments);
      setBlockedSlots(agenda.blockedSlots);
      setBarbers(barberData.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar agenda.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, barberId, status]);

  const timeline = useMemo(() => {
    const items = [
      ...appointments.map((appointment) => ({
        id: appointment.id,
        type: "appointment" as const,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        appointment,
      })),
      ...blockedSlots.map((slot) => ({
        id: slot.id,
        type: "blocked" as const,
        startTime: slot.startTime,
        endTime: slot.endTime,
        slot,
      })),
    ];
    return items.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [appointments, blockedSlots]);

  const nextAppointmentId = useMemo(() => {
    if (date !== getTodayInputValue()) return null;
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return appointments.find((appointment) => timeToMinutes(appointment.endTime) >= nowMinutes)?.id ?? null;
  }, [appointments, date]);

  function requestStatusChange(appointment: Appointment, nextStatus: AppointmentStatus) {
    const confirmations: Partial<
      Record<AppointmentStatus, Omit<StatusConfirmation, "appointment" | "nextStatus">>
    > = {
      CANCELLED: {
        title: "Cancelar cita",
        description: `Cancelar la cita de ${appointment.customer.fullName} liberara el horario ${appointment.startTime}.`,
        confirmLabel: "Cancelar cita",
        destructive: true,
      },
      NO_SHOW: {
        title: "Marcar no-show",
        description:
          "Esto registrara una penalizacion pendiente de $100 MXN para el cliente. Usalo solo si la persona no asistio.",
        confirmLabel: "Marcar no-show",
        destructive: true,
      },
      COMPLETED: {
        title: "Completar cita",
        description: "Marca la cita como atendida. Esta acción se guarda en el historial.",
        confirmLabel: "Completar cita",
        destructive: false,
      },
    };
    const confirmation = confirmations[nextStatus];
    if (confirmation) {
      setStatusConfirmation({ appointment, nextStatus, ...confirmation });
      return;
    }
    void updateStatus(appointment, nextStatus);
  }

  async function updateStatus(
    appointment: Appointment,
    nextStatus: AppointmentStatus,
    throwOnError = false
  ) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        throw new Error(await readApiError(res, "No se pudo actualizar la cita."));
      }
      await load();
      setSelectedAppointment(null);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Error al guardar.";
      setError(message);
      if (throwOnError) throw new Error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          <FiAlertTriangle aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <SectionCard
        kicker="Filtros"
        title="Vista del día"
        description="Filtra por fecha, barbero o estado para ajustar la agenda."
      >
        <div className="grid gap-3 md:grid-cols-3">
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Día
            <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Barbero
            <select className="input" value={barberId} onChange={(event) => setBarberId(event.target.value)}>
              <option value="">Todos</option>
              {barbers.map((barber) => (
                <option key={barber.id} value={barber.id}>{barber.name}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Estado
            <select className="input" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Todos</option>
              {statuses.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
        </div>
      </SectionCard>

      <WalkInBlockForm
        barbers={barbers}
        initialDate={date}
        initialBarberId={barberId}
        onCreated={load}
        compact
      />

      <SectionCard
        kicker="Agenda diaria"
        title={formatPrettyDate(date)}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="pill pill-success">{appointments.length} citas</span>
            <span className="pill pill-neutral">{blockedSlots.length} bloqueos</span>
          </div>
        }
      >
        <div className="grid gap-3">
          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-cream/40 p-6 text-center text-sm text-neutral-500">
              Cargando agenda…
            </div>
          ) : timeline.length === 0 ? (
            <EmptyState
              icon={<FiCalendar aria-hidden />}
              title="Sin movimientos para este día"
              description="No hay citas ni bloqueos. Puedes crear una cita manual desde la sección de Citas o registrar un walk-in arriba."
            />
          ) : (
            timeline.map((item) =>
              item.type === "blocked" ? (
                <article
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-stone-50/80 p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex items-start gap-4">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-stone-200 text-neutral-700">
                      <FiCoffee aria-hidden />
                    </div>
                    <div>
                      <p className="text-lg font-bold tabular-nums text-neutral-950">
                        {item.startTime} – {item.endTime}
                      </p>
                      <p className="mt-0.5 text-sm text-neutral-600">
                        Bloqueado · {item.slot.barber?.name ?? "Barbero"}
                      </p>
                      <p className="mt-0.5 text-sm text-neutral-500">
                        {item.slot.reason || "Sin motivo"}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone="neutral">Bloqueo</StatusBadge>
                </article>
              ) : (
                <article
                  key={item.id}
                  className={cn(
                    "rounded-2xl border bg-white p-4 transition shadow-[0_22px_40px_-32px_rgba(23,23,23,0.35)]",
                    item.appointment.id === nextAppointmentId
                      ? "border-brand bg-gradient-to-br from-brand-soft/60 to-white ring-1 ring-brand/30"
                      : "border-stone-200"
                  )}
                >
                  <div className="grid gap-4 lg:grid-cols-[10rem_1fr_19rem]">
                    <div className="flex items-start gap-3 lg:flex-col lg:gap-1">
                      <div>
                        <p className="font-display text-3xl font-bold tabular-nums text-neutral-950">
                          {item.startTime}
                        </p>
                        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                          hasta {item.endTime}
                        </p>
                      </div>
                      {item.appointment.id === nextAppointmentId && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-black">
                          Próxima
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold text-neutral-950">
                        {item.appointment.customer.fullName}
                      </h3>
                      <p className="mt-1 inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-neutral-600">
                        <span className="font-semibold text-neutral-800">
                          {item.appointment.service.name}
                        </span>
                        <span className="text-neutral-400">·</span>
                        <span>{item.appointment.service.durationMinutes} min</span>
                        <span className="text-neutral-400">·</span>
                        <span className="inline-flex items-center gap-1">
                          <FiUser aria-hidden className="text-xs text-neutral-400" />
                          {item.appointment.barber.name}
                        </span>
                      </p>
                      <p className="mt-1 text-sm text-neutral-500">
                        {item.appointment.customer.phone}
                      </p>
                      {item.appointment.notes && (
                        <p className="mt-2 inline-flex items-start gap-2 rounded-xl bg-cream/80 p-3 text-sm text-neutral-700">
                          <FiInfo aria-hidden className="mt-0.5 shrink-0 text-brand-dark" />
                          {item.appointment.notes}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <StatusBadge tone={statusTone[item.appointment.status]}>
                          {statusLabels[item.appointment.status]}
                        </StatusBadge>
                        <StatusBadge tone={item.appointment.paymentStatus === "PAID" ? "success" : "neutral"}>
                          {item.appointment.paymentMethod === "CASH" ? "Efectivo" : "Mercado Pago"} · {item.appointment.paymentStatus}
                        </StatusBadge>
                        <StatusBadge tone={item.appointment.hasCancellationToken ? "info" : "neutral"}>
                          {item.appointment.hasCancellationToken ? "Cancelación activa" : "Sin link"}
                        </StatusBadge>
                      </div>
                    </div>
                    <div className="grid gap-3">
                      <AdminWhatsAppActions appointment={item.appointment} compact onActionComplete={load} />
                      <div className="flex flex-wrap gap-2">
                        {allowedTransitions[item.appointment.status].map((nextStatus) => (
                          <button
                            key={nextStatus}
                            type="button"
                            className="btn-outline min-h-0 rounded-xl px-3 py-2 text-xs"
                            disabled={saving}
                            onClick={() => requestStatusChange(item.appointment, nextStatus)}
                          >
                            {statuses.find((entry) => entry.value === nextStatus)?.label ?? nextStatus}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="btn-primary min-h-0 rounded-xl px-3 py-2 text-xs"
                          onClick={() => setSelectedAppointment(item.appointment)}
                        >
                          Ver detalle
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              )
            )
          )}
        </div>
      </SectionCard>

      <AppointmentDetailModal
        appointment={selectedAppointment}
        onClose={() => setSelectedAppointment(null)}
        onStatusChange={requestStatusChange}
        statusOptions={selectedAppointment ? allowedTransitions[selectedAppointment.status] : []}
      />

      <ConfirmDialog
        open={Boolean(statusConfirmation)}
        title={statusConfirmation?.title ?? "Confirmar cambio"}
        description={statusConfirmation?.description ?? ""}
        confirmLabel={statusConfirmation?.confirmLabel ?? "Confirmar"}
        pendingLabel="Guardando..."
        destructive={statusConfirmation?.destructive ?? true}
        onClose={() => setStatusConfirmation(null)}
        onConfirm={async () => {
          if (!statusConfirmation) return;
          await updateStatus(
            statusConfirmation.appointment,
            statusConfirmation.nextStatus,
            true
          );
        }}
      />
    </div>
  );
}

export default AdminAgendaClient;

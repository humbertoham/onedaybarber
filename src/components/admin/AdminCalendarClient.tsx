"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FiArrowLeft, FiArrowRight, FiCalendar } from "react-icons/fi";
import type { Appointment, Barber, BlockedSlot } from "@/lib/types";
import { cn, getTodayInputValue } from "@/lib/utils";
import WalkInBlockForm from "@/components/admin/WalkInBlockForm";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";

type CalendarResponse = {
  weekStart: string;
  weekEnd: string;
  days: string[];
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
};

type ListResponse<T> = { items: T[] };

const DAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const statusTone: Record<Appointment["status"], StatusTone> = {
  PENDING: "warning",
  PENDING_PAYMENT: "info",
  CONFIRMED: "success",
  COMPLETED: "neutral",
  CANCELLED: "danger",
  NO_SHOW: "danger",
};

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function getMonday(date: string) {
  const value = new Date(`${date}T00:00:00.000Z`);
  const day = value.getUTCDay() || 7;
  value.setUTCDate(value.getUTCDate() - day + 1);
  return value.toISOString().slice(0, 10);
}

function dayLabel(value: string, index: number) {
  try {
    const dn = new Date(`${value}T00:00:00.000Z`).getUTCDate();
    return { name: DAY_LABELS[index] ?? "", num: dn };
  } catch {
    return { name: DAY_LABELS[index] ?? "", num: value.slice(8, 10) };
  }
}

function formatRange(weekStart: string, weekEnd: string) {
  try {
    const a = new Date(`${weekStart}T00:00:00.000Z`).toLocaleDateString("es-MX", {
      day: "numeric",
      month: "short",
    });
    const b = new Date(`${weekEnd}T00:00:00.000Z`).toLocaleDateString("es-MX", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${a} – ${b}`;
  } catch {
    return `${weekStart} – ${weekEnd}`;
  }
}

async function readApiError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
  return data?.message ?? data?.error ?? fallback;
}

export function AdminCalendarClient() {
  const today = getTodayInputValue();
  const [weekStart, setWeekStart] = useState(getMonday(today));
  const [barberId, setBarberId] = useState("");
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({ weekStart });
      if (barberId) query.set("barberId", barberId);
      const [calendarRes, barbersRes] = await Promise.all([
        fetch(`/api/admin/calendar?${query.toString()}`, { cache: "no-store" }),
        fetch("/api/admin/barbers", { cache: "no-store" }),
      ]);
      if (!calendarRes.ok) throw new Error(await readApiError(calendarRes, "No se pudo cargar el calendario."));
      if (!barbersRes.ok) throw new Error(await readApiError(barbersRes, "No se pudieron cargar los barberos."));
      const calendar = (await calendarRes.json()) as CalendarResponse;
      const barberData = (await barbersRes.json()) as ListResponse<Barber>;
      setData(calendar);
      setBarbers(barberData.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar calendario.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart, barberId]);

  const grouped = useMemo(() => {
    const days = data?.days ?? [];
    return days.map((day, index) => ({
      day,
      index,
      appointments: (data?.appointments ?? []).filter(
        (appointment) => appointment.appointmentDate.slice(0, 10) === day
      ),
      blockedSlots: (data?.blockedSlots ?? []).filter(
        (slot) => slot.blockDate.slice(0, 10) === day
      ),
    }));
  }, [data]);

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          {error}
        </div>
      )}

      <SectionCard
        kicker="Vista semanal"
        title={data ? formatRange(data.weekStart, data.weekEnd) : "Semana"}
        description="Filtra por barbero y navega semana por semana."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-outline h-10 rounded-xl text-xs"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
              aria-label="Semana anterior"
            >
              <FiArrowLeft aria-hidden /> Anterior
            </button>
            <button
              type="button"
              className="btn-outline h-10 rounded-xl text-xs"
              onClick={() => setWeekStart(getMonday(today))}
            >
              Hoy
            </button>
            <button
              type="button"
              className="btn-outline h-10 rounded-xl text-xs"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
              aria-label="Semana siguiente"
            >
              Siguiente <FiArrowRight aria-hidden />
            </button>
          </div>
        }
      >
        <div className="grid gap-3 md:grid-cols-2 md:items-end">
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Semana inicia
            <input
              className="input"
              type="date"
              value={weekStart}
              onChange={(event) => setWeekStart(getMonday(event.target.value))}
            />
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
        </div>
      </SectionCard>

      <WalkInBlockForm
        barbers={barbers}
        initialDate={weekStart}
        initialBarberId={barberId}
        onCreated={load}
        compact
      />

      <SectionCard
        kicker="Calendario"
        title="Resumen semanal"
        description="Citas y bloqueos por día. Haz clic en una cita para abrir la agenda del día."
      >
        {loading ? (
          <div className="rounded-2xl border border-stone-200 bg-cream/40 p-8 text-center text-neutral-500">
            Cargando calendario…
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7">
            {grouped.map((day) => {
              const isToday = day.day === today;
              const { name, num } = dayLabel(day.day, day.index);
              return (
                <article
                  key={day.day}
                  className={cn(
                    "flex min-h-72 flex-col rounded-2xl border bg-white p-3 transition",
                    isToday
                      ? "border-brand bg-gradient-to-b from-brand-soft/60 to-white ring-1 ring-brand/30"
                      : "border-stone-200"
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className={cn(
                        "text-[10px] font-bold uppercase tracking-[0.14em]",
                        isToday ? "text-brand-dark" : "text-neutral-500"
                      )}>
                        {name}
                      </p>
                      <p className="font-display text-2xl font-bold leading-none text-neutral-950">
                        {num}
                      </p>
                    </div>
                    <Link
                      href={`/admin/agenda?date=${day.day}`}
                      className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-neutral-700 transition hover:border-brand/60 hover:text-brand-dark"
                    >
                      Agenda
                    </Link>
                  </div>

                  <div className="mt-3 grid flex-1 gap-2">
                    {day.appointments.length === 0 && day.blockedSlots.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-stone-200 bg-cream/40 p-3 text-center text-[11px] font-semibold text-neutral-400">
                        Sin movimientos
                      </p>
                    ) : (
                      <>
                        {day.appointments.map((appointment) => (
                          <Link
                            key={appointment.id}
                            href={`/admin/agenda?date=${day.day}`}
                            className="group rounded-xl border border-stone-200 bg-white p-2.5 text-xs transition hover:-translate-y-0.5 hover:border-brand hover:shadow-[0_12px_30px_-20px_rgba(208,136,25,0.6)]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="rounded-md bg-cream px-1.5 py-0.5 font-bold tabular-nums text-neutral-900">
                                {appointment.startTime}
                              </span>
                              <StatusBadge tone={statusTone[appointment.status]} dot={false}>
                                {appointment.status === "PENDING_PAYMENT" ? "Pago" : appointment.status === "CONFIRMED" ? "OK" : appointment.status === "PENDING" ? "Pend" : appointment.status === "CANCELLED" ? "Canc" : appointment.status === "NO_SHOW" ? "NS" : "Comp"}
                              </StatusBadge>
                            </div>
                            <p className="mt-1.5 truncate font-bold text-neutral-950">
                              {appointment.customer.fullName}
                            </p>
                            <p className="mt-0.5 truncate text-neutral-600">
                              {appointment.service.name}
                            </p>
                            <p className="mt-0.5 truncate text-neutral-400">
                              {appointment.barber.name}
                            </p>
                          </Link>
                        ))}
                        {day.blockedSlots.map((slot) => (
                          <div
                            key={slot.id}
                            className="rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs"
                          >
                            <p className="font-bold tabular-nums text-neutral-950">
                              {slot.startTime}–{slot.endTime}
                            </p>
                            <p className="mt-0.5 truncate text-neutral-600">
                              {slot.barber?.name ?? "Barbero"}
                            </p>
                            <p className="mt-0.5 truncate text-neutral-400">
                              {slot.reason || "Bloqueo"}
                            </p>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {!loading && data && data.appointments.length === 0 && data.blockedSlots.length === 0 && (
          <EmptyState
            icon={<FiCalendar aria-hidden />}
            title="Semana sin actividad"
            description="No hay citas ni bloqueos en este rango. Cambia de semana o ajusta el filtro de barbero."
            className="mt-4"
          />
        )}
      </SectionCard>
    </div>
  );
}

export default AdminCalendarClient;

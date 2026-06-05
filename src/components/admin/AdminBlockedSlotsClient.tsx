"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiClock, FiTrash2 } from "react-icons/fi";
import type { Barber, BlockedSlot } from "@/lib/types";
import { BUSINESS_HOURS } from "@/lib/constants";
import { getTodayInputValue } from "@/lib/utils";
import WalkInBlockForm from "@/components/admin/WalkInBlockForm";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";

type ListResponse<T> = { items: T[] };

const initialForm = {
  barberId: "",
  date: getTodayInputValue(),
  startTime: BUSINESS_HOURS.openTime,
  endTime: "11:45",
  reason: "",
};

async function responseError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  return data?.error ?? fallback;
}

function formatDate(value: string) {
  return value.slice(0, 10);
}

const WORKDAYS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

export function AdminBlockedSlotsClient() {
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlot[]>([]);
  const [filters, setFilters] = useState({
    date: getTodayInputValue(),
    barberId: "",
  });
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BlockedSlot | null>(null);

  const activeBarbers = useMemo(
    () => barbers.filter((barber) => barber.isActive),
    [barbers]
  );

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      if (filters.date) query.set("date", filters.date);
      if (filters.barberId) query.set("barberId", filters.barberId);

      const [barbersRes, slotsRes] = await Promise.all([
        fetch("/api/admin/barbers", { cache: "no-store" }),
        fetch(`/api/admin/blocked-slots?${query.toString()}`, { cache: "no-store" }),
      ]);

      if (!barbersRes.ok) {
        throw new Error(await responseError(barbersRes, "No se pudieron cargar los barberos."));
      }
      if (!slotsRes.ok) {
        throw new Error(await responseError(slotsRes, "No se pudieron cargar los bloqueos."));
      }

      const barbersData = (await barbersRes.json()) as ListResponse<Barber>;
      const slotsData = (await slotsRes.json()) as ListResponse<BlockedSlot>;
      setBarbers(barbersData.items);
      setBlockedSlots(slotsData.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar horarios.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.date, filters.barberId]);

  async function createBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/blocked-slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo bloquear el horario."));
      }

      setSuccess("Horario bloqueado correctamente.");
      setForm((current) => ({
        ...initialForm,
        date: current.date,
        barberId: current.barberId,
      }));
      setFilters((current) => ({
        ...current,
        date: form.date,
        barberId: form.barberId,
      }));
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Error al guardar.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteBlock(id: string) {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/blocked-slots/${id}`, { method: "DELETE" });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo eliminar el bloqueo."));
      }
      setSuccess("Bloqueo eliminado.");
      await load();
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : "Error al eliminar.";
      setError(message);
      throw new Error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionCard
        kicker="Horario base"
        title="Disponibilidad semanal"
        description="Horario operativo de la barbería. Los bloqueos puntuales se administran abajo."
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {WORKDAYS.map((day) => (
            <article
              key={day}
              className="rounded-2xl border border-stone-200 bg-gradient-to-br from-white to-cream/40 p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-neutral-950">{day}</h3>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand-dark">
                  <FiClock aria-hidden />
                </span>
              </div>
              <p className="mt-3 text-sm font-bold tabular-nums text-neutral-700">11:00 – 20:00</p>
              <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                Horario base
              </p>
            </article>
          ))}
        </div>
      </SectionCard>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          <FiAlertTriangle aria-hidden className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
          <FiCheckCircle aria-hidden className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <WalkInBlockForm
        barbers={barbers}
        initialDate={filters.date}
        initialBarberId={filters.barberId}
        onCreated={load}
        compact
      />

      <SectionCard
        kicker="Bloqueo manual"
        title="Bloquear horario"
        description="Usa bloqueos para walk-ins, descansos, ajustes de agenda o tiempos no disponibles."
      >
        <form onSubmit={createBlock} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Barbero
            <select
              className="input"
              required
              value={form.barberId}
              onChange={(event) =>
                setForm((current) => ({ ...current, barberId: event.target.value }))
              }
            >
              <option value="">Seleccionar</option>
              {activeBarbers.map((barber) => (
                <option key={barber.id} value={barber.id}>
                  {barber.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Fecha
            <input
              className="input"
              type="date"
              required
              value={form.date}
              onChange={(event) =>
                setForm((current) => ({ ...current, date: event.target.value }))
              }
            />
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Inicio
            <input
              className="input"
              type="time"
              required
              value={form.startTime}
              onChange={(event) =>
                setForm((current) => ({ ...current, startTime: event.target.value }))
              }
            />
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Fin
            <input
              className="input"
              type="time"
              required
              value={form.endTime}
              onChange={(event) =>
                setForm((current) => ({ ...current, endTime: event.target.value }))
              }
            />
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Motivo
            <input
              className="input"
              value={form.reason}
              onChange={(event) =>
                setForm((current) => ({ ...current, reason: event.target.value }))
              }
              placeholder="Opcional"
            />
          </label>
          <div className="md:col-span-2 xl:col-span-5">
            <button className="btn-primary mt-1" disabled={saving}>
              {saving ? "Guardando…" : "Bloquear horario"}
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        kicker="Listado"
        title="Bloqueos registrados"
        description="Los bloqueos se excluyen automáticamente del flujo público de reservas."
        action={
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
              Fecha
              <input
                className="input"
                type="date"
                value={filters.date}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, date: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
              Barbero
              <select
                className="input"
                value={filters.barberId}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, barberId: event.target.value }))
                }
              >
                <option value="">Todos</option>
                {barbers.map((barber) => (
                  <option key={barber.id} value={barber.id}>
                    {barber.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        }
        bodyClassName="-mx-1"
      >
        {loading ? (
          <div className="rounded-2xl border border-stone-200 bg-cream/40 p-6 text-center text-sm text-neutral-500">
            Cargando bloqueos…
          </div>
        ) : blockedSlots.length === 0 ? (
          <EmptyState
            icon={<FiClock aria-hidden />}
            title="Sin bloqueos"
            description="No hay horarios bloqueados para estos filtros."
          />
        ) : (
          <div className="table-wrap admin-scroll overflow-x-auto">
            <table className="min-w-[760px] w-full text-sm">
              <thead className="text-left text-[11px] font-bold uppercase tracking-[0.06em] text-neutral-500">
                <tr>
                  <th className="px-4 py-3.5">Fecha</th>
                  <th className="px-4 py-3.5">Horario</th>
                  <th className="px-4 py-3.5">Barbero</th>
                  <th className="px-4 py-3.5">Motivo</th>
                  <th className="px-4 py-3.5">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {blockedSlots.map((slot) => (
                  <tr key={slot.id}>
                    <td className="px-4 py-4 font-bold text-neutral-950">
                      {formatDate(slot.blockDate)}
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-lg bg-cream px-2 py-1 font-bold tabular-nums text-neutral-950">
                        {slot.startTime}–{slot.endTime}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-neutral-700">
                      {slot.barber?.name ?? "Barbero"}
                    </td>
                    <td className="px-4 py-4 text-neutral-700">
                      {slot.reason || "Sin motivo"}
                    </td>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        className="btn-outline min-h-0 rounded-xl px-3 py-2 text-xs"
                        disabled={saving}
                        onClick={() => setDeleteTarget(slot)}
                      >
                        <FiTrash2 aria-hidden /> Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar bloqueo"
        description={
          <>
            <p>
              Eliminaras el bloqueo de{" "}
              <b>
                {deleteTarget?.startTime}-{deleteTarget?.endTime}
              </b>
              {deleteTarget?.barber?.name ? ` para ${deleteTarget.barber.name}` : ""}.
            </p>
            <p className="mt-2">
              El horario volvera a estar disponible para nuevas citas si no hay otra cita o bloqueo
              ocupandolo.
            </p>
          </>
        }
        confirmLabel="Eliminar bloqueo"
        pendingLabel="Eliminando..."
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteBlock(deleteTarget.id);
        }}
      />

      {/* TODO Phase 6: add per-barber availability rules, holidays,
          approved-provider reminders, and stronger DB-level overlap protection. */}
    </div>
  );
}

export default AdminBlockedSlotsClient;

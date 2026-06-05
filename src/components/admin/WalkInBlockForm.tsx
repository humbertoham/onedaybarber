"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiUserPlus } from "react-icons/fi";
import { BUSINESS_HOURS } from "@/lib/constants";
import type { Barber } from "@/lib/types";
import { getTodayInputValue } from "@/lib/utils";
import SectionCard from "@/components/ui/SectionCard";

type WalkInBlockFormProps = {
  barbers: Barber[];
  initialDate?: string;
  initialBarberId?: string;
  onCreated?: () => void;
  compact?: boolean;
};

const durationOptions = [30, 45, 60, 90, 120];

function addMinutes(time: string, minutes: number) {
  const [hours, mins] = time.split(":").map(Number);
  const total = hours * 60 + mins + minutes;
  const nextHours = Math.floor(total / 60);
  const nextMinutes = total % 60;
  return `${String(nextHours).padStart(2, "0")}:${String(nextMinutes).padStart(2, "0")}`;
}

async function responseError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
  return data?.message ?? data?.error ?? fallback;
}

export function WalkInBlockForm({
  barbers,
  initialDate = getTodayInputValue(),
  initialBarberId = "",
  onCreated,
}: WalkInBlockFormProps) {
  const [form, setForm] = useState({
    barberId: initialBarberId,
    date: initialDate,
    startTime: BUSINESS_HOURS.openTime,
    duration: 45,
    reason: "Cliente presencial",
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeBarbers = useMemo(
    () => barbers.filter((barber) => barber.isActive),
    [barbers]
  );

  useEffect(() => {
    setForm((current) => ({
      ...current,
      date: initialDate,
      barberId: initialBarberId || current.barberId,
    }));
  }, [initialBarberId, initialDate]);

  async function createBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/blocked-slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberId: form.barberId,
          date: form.date,
          startTime: form.startTime,
          endTime: addMinutes(form.startTime, form.duration),
          reason: form.reason || "Cliente presencial",
        }),
      });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo bloquear el horario."));
      }
      setMessage("Bloqueo creado para cliente presencial.");
      onCreated?.();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Error al bloquear.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard
      kicker="Walk-in"
      title="Cliente presencial"
      description="Cuando entra un cliente sin cita previa, bloquea su sillón para evitar dobles reservas."
      className="border-brand/20 bg-gradient-to-br from-brand-soft/40 via-white to-white"
    >
      <form onSubmit={createBlock} className="space-y-4">
        {error && (
          <p className="inline-flex items-center gap-2 text-sm font-bold text-red-700">
            <FiAlertTriangle aria-hidden /> {error}
          </p>
        )}
        {message && (
          <p className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700">
            <FiCheckCircle aria-hidden /> {message}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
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
            Duración
            <select
              className="input"
              value={form.duration}
              onChange={(event) =>
                setForm((current) => ({ ...current, duration: Number(event.target.value) }))
              }
            >
              {durationOptions.map((duration) => (
                <option key={duration} value={duration}>
                  {duration} min
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Motivo
            <input
              className="input"
              value={form.reason}
              onChange={(event) =>
                setForm((current) => ({ ...current, reason: event.target.value }))
              }
            />
          </label>
        </div>

        <button className="btn-primary" disabled={saving}>
          <FiUserPlus aria-hidden /> {saving ? "Bloqueando…" : "Bloquear por cliente presencial"}
        </button>
      </form>
    </SectionCard>
  );
}

export default WalkInBlockForm;

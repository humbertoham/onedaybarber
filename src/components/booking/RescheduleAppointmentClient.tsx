"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BookingDatePicker from "./BookingDatePicker";
import TimeSlotSelector from "./TimeSlotSelector";
import type { TimeSlot } from "@/lib/types";
import { ApiError, sendJson } from "@/lib/client-api";

export default function RescheduleAppointmentClient({ token, originalDate, originalTime, today, lastDate }: {
  token: string; originalDate: string; originalTime: string; today: string; lastDate: string;
}) {
  const router = useRouter();
  const [date, setDate] = useState(originalDate <= lastDate ? originalDate : today);
  const [slots, setSlots] = useState<TimeSlot[]>();
  const [selected, setSelected] = useState<TimeSlot>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function load() {
    const { items } = await sendJson<{ items: TimeSlot[] }>("/api/appointments/reschedule", "POST", { token, date, action: "slots" });
    setSlots(items.filter((slot) => date !== originalDate || slot.value !== originalTime));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      if (!selected) await load();
      else {
        await sendJson("/api/appointments/reschedule", "POST", { token, date, time: selected.value, action: "move" });
        setSelected(undefined);
        setSlots(undefined);
        setSuccess("Tu cita se reprogramó.");
        router.refresh();
      }
    } catch (failure) {
      setError((failure as Error).message);
      if (failure instanceof ApiError && failure.code === "SLOT_UNAVAILABLE") {
        setSelected(undefined);
        setSlots(undefined);
        await load().catch(() => {});
      }
    } finally { setBusy(false); }
  }

  return <details className="mt-5 border-t border-border pt-4">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">Reprogramar cita</summary>
    <form onSubmit={submit} className="mt-4 space-y-3">
      <fieldset className="space-y-3" disabled={busy}>
        <BookingDatePicker label="Nueva fecha" value={date} min={today} max={lastDate}
          onChange={(value) => { setDate(value); setSlots(undefined); setSelected(undefined); setSuccess(""); setError(""); }} />
        {slots?.length ? <TimeSlotSelector slots={slots} selectedTime={selected?.value} onSelect={setSelected} /> :
          slots && <p role="status">No hay otro horario disponible para esta fecha.</p>}
        <button className="btn-primary" disabled={Boolean(slots?.length && !selected)}>
          {busy ? "Consultando…" : selected ? "Confirmar nuevo horario" : "Buscar horarios"}
        </button>
      </fieldset>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {success && <p role="status" className="font-semibold text-success">{success}</p>}
    </form>
  </details>;
}

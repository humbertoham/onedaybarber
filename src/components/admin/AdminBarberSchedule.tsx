"use client";

import { useState } from "react";
import { sendJson } from "@/lib/client-api";
import type { Interval, WeeklyHours } from "@/lib/scheduling";
import { useApi } from "@/lib/use-api";
import { getTodayInputValue } from "@/lib/utils";
import { AdminError, AdminField } from "./AdminFeedback";
import { HoursEditor, WeeklyHoursEditor } from "./HoursEditor";

type Schedule = {
  weeklyHours: WeeklyHours | null; businessHours: WeeklyHours;
  exceptions: Array<{ id: string; date: string; hours: Interval[]; reason: string | null }>;
  blockedSlots: Array<{ id: string; date: string; startTime: string; endTime: string; reason: string | null }>;
};

export default function AdminBarberSchedule({ id }: { id: string }) {
  const [revision, refresh] = useState(0);
  const [notice, setNotice] = useState("");
  const url = "/api/admin/barbers/" + id + "/schedule";
  const schedule = useApi<Schedule>(url, revision);
  if (schedule.error) return <AdminError error={schedule.error} />;
  return <div className="space-y-4">
    {notice && <p role="status" className="rounded-sm bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
    {schedule.data ? <ScheduleForms key={id + revision} url={url} schedule={schedule.data}
      onSaved={(message, reload) => { setNotice(message); if (reload) refresh(revision + 1); }} /> :
      <p role="status">Cargando horarios…</p>}
  </div>;
}

function ScheduleForms({ url, schedule, onSaved }: {
  url: string; schedule: Schedule; onSaved: (message: string, refresh: boolean) => void;
}) {
  const today = getTodayInputValue();
  const [weekly, setWeekly] = useState(schedule.weeklyHours ?? schedule.businessHours);
  const [inherit, setInherit] = useState(schedule.weeklyHours === null);
  const [exception, setException] = useState<{ date: string; hours: Interval[]; reason: string }>({ date: today, hours: [], reason: "" });
  const [block, setBlock] = useState({ from: today, to: today, reason: "", allDay: false, start: "13:00", end: "14:00" });
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  async function save(input: unknown, message: string, confirm = false) {
    if (busy || (confirm && !window.confirm("¿Confirmas el cambio de horario?"))) return;
    setBusy(true);
    setError(undefined);
    try {
      await sendJson(url, "PATCH", input);
      onSaved(message, (input as { action: string }).action !== "weekly");
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  }

  const card = "space-y-3 rounded-sm border border-border bg-white p-4";
  return <div className="space-y-4">
    <AdminError error={error} />
    <form className={card} onSubmit={(event) => {
      event.preventDefault();
      void save({ action: "weekly", hours: inherit ? null : weekly }, "Horario semanal guardado.");
    }}>
      <h3 className="font-display text-lg font-bold">Horario semanal</h3>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={inherit} onChange={(event) => setInherit(event.target.checked)} /> Usar horario de la barbería</label>
      {!inherit && <><p className="text-sm">Deja un día sin tramos para marcar descanso. Separa los tramos para las pausas de comida.</p>
        <WeeklyHoursEditor value={weekly} onChange={setWeekly} /></>}
      <button className="btn-primary" disabled={busy}>Guardar horario</button>
    </form>
    <form className={card} onSubmit={(event) => {
      event.preventDefault();
      void save({ action: "exception", ...exception }, "Excepción guardada.");
    }}>
      <h3 className="font-display text-lg font-bold">Excepción por fecha</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <AdminField label="Fecha de excepción"><input type="date" className="input mt-1" min={today} required value={exception.date}
          onChange={(event) => setException({ ...exception, date: event.target.value })} /></AdminField>
        <AdminField label="Motivo"><input className="input mt-1" maxLength={200} value={exception.reason}
          onChange={(event) => setException({ ...exception, reason: event.target.value })} /></AdminField>
      </div>
      <HoursEditor value={exception.hours} onChange={(hours) => setException({ ...exception, hours })} />
      <button className="btn-primary" disabled={busy}>Guardar excepción</button>
      {!!schedule.exceptions.length && <ul className="space-y-2 border-t border-border pt-3">{schedule.exceptions.map((entry) => <li key={entry.id} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="grow">{entry.date} · {entry.hours.map(({ start, end }) => start + "–" + end).join(", ") || "Día libre"} {entry.reason}</span>
        <button type="button" className="btn-outline" onClick={() => setException({ date: entry.date, hours: entry.hours, reason: entry.reason ?? "" })}>Editar</button>
        <button type="button" className="btn-outline" disabled={busy}
          onClick={() => void save({ action: "exception", date: entry.date, hours: null }, "Excepción eliminada.", true)}>Quitar excepción</button>
      </li>)}</ul>}
    </form>
    <form className={card} onSubmit={(event) => {
      event.preventDefault();
      void save({ action: "block", from: block.from, to: block.to, reason: block.reason,
        interval: block.allDay ? { start: "00:00", end: "24:00" } : { start: block.start, end: block.end } }, "Bloqueo guardado.");
    }}>
      <h3 className="font-display text-lg font-bold">Bloqueos y vacaciones</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <AdminField label="Primer día"><input type="date" className="input mt-1" min={today} required value={block.from}
          onChange={(event) => setBlock({ ...block, from: event.target.value, to: block.to < event.target.value ? event.target.value : block.to })} /></AdminField>
        <AdminField label="Último día"><input type="date" className="input mt-1" min={block.from} required value={block.to}
          onChange={(event) => setBlock({ ...block, to: event.target.value })} /></AdminField>
        {!block.allDay && <>
          <AdminField label="Hora inicial del bloqueo"><input type="time" className="input mt-1" required value={block.start}
            onChange={(event) => setBlock({ ...block, start: event.target.value })} /></AdminField>
          <AdminField label="Hora final del bloqueo"><input type="time" className="input mt-1" required value={block.end}
            onChange={(event) => setBlock({ ...block, end: event.target.value })} /></AdminField>
        </>}
      </div>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={block.allDay} onChange={(event) => setBlock({ ...block, allDay: event.target.checked })} /> Todo el día</label>
      <AdminField label="Motivo del bloqueo"><input className="input mt-1" maxLength={200} value={block.reason}
        onChange={(event) => setBlock({ ...block, reason: event.target.value })} /></AdminField>
      <button className="btn-primary" disabled={busy}>Bloquear el horario</button>
      {!!schedule.blockedSlots.length && <ul className="max-h-80 space-y-2 overflow-y-auto border-t border-border pt-3">
        {schedule.blockedSlots.map((entry) => <li key={entry.id} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="grow">{entry.date} · {entry.startTime}–{entry.endTime} {entry.reason}</span>
          <button type="button" className="btn-outline" disabled={busy}
            onClick={() => void save({ action: "unblock", id: entry.id }, "Bloqueo eliminado.", true)}>Quitar bloqueo</button>
        </li>)}
      </ul>}
    </form>
  </div>;
}

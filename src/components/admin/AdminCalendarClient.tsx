"use client";

import { useCallback, useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { addDays } from "@/lib/scheduling";
import { dateLabel, paymentLabels, statusLabels } from "@/lib/display";
import type { Appointment, Barber, Service } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { AdminError, AdminField } from "./AdminFeedback";
import AppointmentDetailModal, { type Editor } from "./AppointmentDetailModal";

const slots = {
  available: { label: "Disponible", style: "bg-emerald-50 text-emerald-800" },
  blocked: { label: "Bloqueado", style: "bg-amber-100 text-amber-900" },
  unavailable: { label: "Sin atención", style: "bg-cream text-muted" },
  occupied: { label: "Ocupado", style: "bg-sky-50 text-sky-900" },
};

const styles = {
  CONFIRMED: "bg-sky-100 text-sky-950", COMPLETED: "bg-emerald-100 text-emerald-950",
  NO_SHOW: "bg-rose-100 text-rose-950", CANCELLED: "bg-stone-200 text-stone-700",
  PENDING: "bg-violet-100 text-violet-950", PENDING_PAYMENT: "bg-violet-100 text-violet-950",
};

type Calendar = {
  dates: string[]; today: string; barbers: { id: string; name: string }[];
  columns: Array<{ date: string; barberId: string; name: string; hours: Array<{
    start: string; end: string; state: keyof typeof slots; items: Appointment[];
  }> }>;
};

export default function AdminCalendarClient({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const [view, setView] = useState<"day" | "week">("day");
  const [barberId, setBarberId] = useState("");
  const [status, setStatus] = useState("");
  const [revision, refresh] = useState(0);
  const [editor, setEditor] = useState<Editor>();
  const [notice, setNotice] = useState("");
  const closeEditor = useCallback(() => setEditor(undefined), []);
  const params = new URLSearchParams({ date, view, ...(barberId ? { barberId } : {}), ...(status ? { status } : {}) });
  const calendar = useApi<Calendar>(date ? "/api/admin/calendar?" + params : null, revision);
  const barbers = useApi<{ items: Barber[] }>("/api/admin/barbers");
  const services = useApi<{ items: Service[] }>("/api/admin/services");

  const columns = calendar.data?.columns ?? [];
  const hours = columns[0]?.hours ?? [];
  const visibleRows = hours.map((_, i) => i).filter((i) =>
    columns.some((col) => col.hours[i].state !== "unavailable" || col.hours[i].items.length),
  );
  const indices = visibleRows.length
    ? hours.map((_, i) => i).slice(visibleRows[0], visibleRows[visibleRows.length - 1] + 1)
    : hours.map((_, i) => i).slice(11, 20);

  return <div className="space-y-4">
    <div className="grid items-end gap-3 rounded-sm border border-border bg-white p-4 sm:grid-cols-2 xl:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,.75fr)_minmax(0,1.55fr)_minmax(0,1.2fr)_auto]">
      <div className="flex gap-2">
        <button className="btn-outline" aria-label="Anterior" onClick={() => setDate(addDays(date || today, view === "day" ? -1 : -7))}><FiChevronLeft /></button>
        <button className="btn-outline" onClick={() => setDate(calendar.data?.today ?? today)}>Hoy</button>
        <button className="btn-outline" aria-label="Siguiente" onClick={() => setDate(addDays(date || today, view === "day" ? 1 : 7))}><FiChevronRight /></button>
      </div>
      <AdminField label="Fecha"><input type="date" className="input mt-1" value={date} onChange={(event) => setDate(event.target.value)} /></AdminField>
      <AdminField label="Vista"><select className="input mt-1" value={view} onChange={(event) => setView(event.target.value === "week" ? "week" : "day")}><option value="day">Día</option><option value="week">Semana</option></select></AdminField>
      <AdminField label="Barbero"><select className="input mt-1" value={barberId} onChange={(event) => setBarberId(event.target.value)}>
        <option value="">Todos</option>{barbers.data?.items.map((barber) => <option value={barber.id} key={barber.id}>{barber.name}</option>)}
      </select></AdminField>
      <AdminField label="Estado de cita"><select className="input mt-1" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">Todos</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></AdminField>
      <button className="btn-primary justify-self-start xl:w-full" disabled={!barbers.data || !services.data || !date}
        onClick={() => setEditor({ date, barberId, time: "" })}>Nueva reservación</button>
    </div>
    <AdminError error={calendar.error ?? barbers.error ?? services.error} />
    {notice && <p role="status" className="rounded-sm bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
    {calendar.loading && <p role="status">Cargando calendario…</p>}
    {calendar.data && columns.length === 0 && <p role="status">No hay barberos para mostrar.</p>}
    {!!columns.length && <div tabIndex={0} aria-label="Calendario de citas. Desliza para recorrer las columnas." className="max-w-full overflow-x-auto rounded-sm border border-border bg-white">
      <table className="w-full border-separate border-spacing-0 text-left text-sm">
        <thead><tr>
          <th scope="col" className="sticky left-0 z-10 bg-cream px-3 py-3">Hora</th>
          {columns.map((col) => <th scope="col" key={col.date + col.barberId} className="min-w-40 border-l border-border bg-cream p-3">
            {col.name}<span className="block text-xs font-normal">{dateLabel(col.date)}</span>
          </th>)}
        </tr></thead>
        <tbody>{indices.map((i) => <tr key={hours[i].start}>
          <th scope="row" className="sticky left-0 border-t border-border bg-white px-3 py-2 align-top tabular-nums">{hours[i].start}</th>
          {columns.map((col) => {
            const hour = col.hours[i];
            const state = slots[hour.state];
            return <td key={col.date + col.barberId} className="space-y-1.5 border-l border-t border-border p-1.5 align-top">
              {hour.items.map((row) => <button key={row.id} className={cn("block w-full break-words rounded-sm p-2 text-left", styles[row.status])}
                onClick={() => setEditor({ item: row })} disabled={!barbers.data || !services.data}>
                <strong>{row.customer.fullName}</strong><span className="block">{row.service.name}</span>
                <span className="block text-xs">{row.startTime}–{row.endTime} · {statusLabels[row.status]}</span>
                <span className="block text-xs">{paymentLabels[row.paymentStatus]}</span>
              </button>)}
              {hour.state === "available" ? <button className={cn("min-h-10 w-full rounded-sm p-2 text-left font-semibold", state.style)}
                disabled={!barbers.data || !services.data}
                onClick={() => setEditor({ date: col.date, barberId: col.barberId, time: hour.start })}>+ Disponible</button>
                : (!hour.items.length || hour.state === "blocked") && <span className={cn("block rounded-sm p-2 text-xs", state.style)}>{state.label}</span>}
            </td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>}
    {editor && barbers.data && services.data && <AppointmentDetailModal editor={editor} barbers={barbers.data.items} services={services.data.items}
      onClose={closeEditor} onSaved={(message) => { closeEditor(); setNotice(message); refresh(revision + 1); }} />}
  </div>;
}

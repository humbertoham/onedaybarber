"use client";

import { useCallback, useState } from "react";
import type { Appointment, Barber, Service } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { dateLabel, paymentLabels, statusLabels } from "@/lib/display";
import { formatMXNFromCents, getTodayInputValue } from "@/lib/utils";
import { AdminError, AdminField } from "./AdminFeedback";
import AppointmentDetailModal, { type Editor } from "./AppointmentDetailModal";

export default function AdminAppointmentsClient({ initialId }: { initialId?: string }) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ search: "", date: "", barberId: "", status: "", paymentStatus: "" });
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [editor, setEditor] = useState<Editor>();
  const [initialOpen, setInitialOpen] = useState(Boolean(initialId));
  const [notice, setNotice] = useState("");
  const close = useCallback(() => { setEditor(undefined); setInitialOpen(false); }, []);
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  query.set("page", String(page));
  const rows = useApi<{ items: Appointment[]; total: number }>("/api/admin/appointments?" + query, revision);
  const selected = useApi<{ item: Appointment }>(initialOpen && initialId ? "/api/admin/appointments/" + encodeURIComponent(initialId) : null);
  const barbers = useApi<{ items: Barber[] }>("/api/admin/barbers");
  const services = useApi<{ items: Service[] }>("/api/admin/services");
  const active = editor ?? (selected.data ? { item: selected.data.item } : undefined);

  function filter(key: keyof typeof filters, value: string) {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  }

  return <div className="space-y-4">
    <div className="grid gap-3 rounded-sm border border-border bg-white p-4 sm:grid-cols-2 xl:grid-cols-3">
      <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); filter("search", search); }}>
        <AdminField label="Nombre, teléfono o referencia"><input type="search" className="input mt-1" maxLength={100}
          value={search} onChange={(event) => { setSearch(event.target.value); if (!event.target.value) filter("search", ""); }} /></AdminField>
        <button className="btn-outline">Buscar</button>
      </form>
      <AdminField label="Fecha"><input type="date" className="input mt-1" value={filters.date} onChange={(event) => filter("date", event.target.value)} /></AdminField>
      <AdminField label="Barbero"><select className="input mt-1" value={filters.barberId} onChange={(event) => filter("barberId", event.target.value)}>
        <option value="">Todos</option>{barbers.data?.items.map((barber) => <option key={barber.id} value={barber.id}>{barber.name}</option>)}
      </select></AdminField>
      <AdminField label="Estado de cita"><select className="input mt-1" value={filters.status} onChange={(event) => filter("status", event.target.value)}>
        <option value="">Todos</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></AdminField>
      <AdminField label="Estado de pago"><select className="input mt-1" value={filters.paymentStatus} onChange={(event) => filter("paymentStatus", event.target.value)}>
        <option value="">Todos</option>{Object.entries(paymentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></AdminField>
      <button className="btn-primary self-end" disabled={!barbers.data || !services.data}
        onClick={() => setEditor({ date: filters.date || getTodayInputValue(), barberId: filters.barberId, time: "" })}>Nueva reservación</button>
    </div>
    <AdminError error={rows.error ?? selected.error ?? barbers.error ?? services.error} />
    {(rows.loading || selected.loading) && <p role="status">Cargando reservaciones…</p>}
    {notice && <p role="status" className="rounded-sm bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
    {rows.data?.items.length === 0 && <p role="status">No hay reservaciones que coincidan con la búsqueda.</p>}
    {!!rows.data?.items.length && <div tabIndex={0} aria-label="Lista de reservaciones" className="max-w-full overflow-x-auto rounded-sm border border-border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-cream"><tr>{["Referencia", "Cliente", "Barbero y servicio", "Fecha y hora", "Importe", "Estado", "Pago"].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead>
        <tbody>{rows.data.items.map((row) => <tr key={row.id} className="border-t border-border">
          <td className="p-3"><button className="block max-w-48 break-all text-left font-bold underline"
            disabled={!barbers.data || !services.data} onClick={() => setEditor({ item: row })}>{row.id}</button></td>
          <td className="p-3">{row.customer.fullName}<span className="block">{row.customer.phone}</span></td>
          <td className="p-3">{row.barber.name}<span className="block">{row.service.name}</span></td>
          <td className="whitespace-nowrap p-3">{dateLabel(row.date)}<span className="block">{row.startTime}–{row.endTime}</span></td>
          <td className="whitespace-nowrap p-3">{formatMXNFromCents(row.priceCents)}</td>
          <td className="p-3">{statusLabels[row.status]}</td><td className="p-3">{paymentLabels[row.paymentStatus]}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    {rows.data && rows.data.total > 40 && <div className="flex items-center gap-3">
      <button className="btn-outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
      <span>Página {page} de {Math.ceil(rows.data.total / 40)}</span>
      <button className="btn-outline" disabled={page * 40 >= rows.data.total} onClick={() => setPage(page + 1)}>Siguiente</button>
    </div>}
    {active && barbers.data && services.data && <AppointmentDetailModal editor={active} barbers={barbers.data.items} services={services.data.items}
      onClose={close} onSaved={(message) => { close(); setNotice(message); refresh(revision + 1); }} />}
  </div>;
}

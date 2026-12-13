"use client";

import { useApi } from "@/lib/use-api";
import Link from "next/link";
import { formatMXNFromCents } from "@/lib/utils";
import { AdminError } from "./AdminFeedback";

type Stats = { todayCount: number; upcoming: number; completed: number; cancelled: number; received: number; due: number; activeServices: number; activeBarbers: number };

export default function AdminDashboardClient() {
  const { data, error, loading } = useApi<Stats>("/api/admin/dashboard");
  return <div className="space-y-6">
    <AdminError error={error} />
    {loading && <p role="status" className="text-sm text-muted">Cargando resumen…</p>}
    {data && <>
      {(!data.activeServices || !data.activeBarbers) && <section className="border border-border bg-white p-4" aria-labelledby="admin-setup">
        <h2 id="admin-setup" className="text-xl font-semibold">Activar la agenda en línea</h2>
        <p className="mt-2 text-sm text-muted">La agenda necesita horarios de atención, al menos un servicio activo con precio y un barbero activo.</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {!data.activeServices && <Link className="text-link" href="/admin/servicios">Agregar servicio</Link>}
          {!data.activeBarbers && <Link className="text-link" href="/admin/barberos">Agregar barbero</Link>}
          <Link className="text-link" href="/admin/ajustes">Revisar horarios</Link>
        </div>
      </section>}
      <section aria-labelledby="admin-today">
        <h2 id="admin-today" className="mb-3 text-xl font-semibold">Hoy</h2>
        <dl className="grid gap-px border border-border bg-border sm:grid-cols-3">
          {Object.entries({
            "Citas de hoy": data.todayCount,
            "Efectivo recibido hoy": formatMXNFromCents(data.received) + " MXN",
            "Pendiente en citas de hoy": formatMXNFromCents(data.due) + " MXN",
          }).map(([label, value]) => <div className="min-w-0 bg-white p-4 lg:p-5" key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-2 break-words text-2xl font-semibold tabular-nums">{value}</dd>
          </div>)}
        </dl>
      </section>
      <section aria-labelledby="admin-appointments-summary">
        <h2 id="admin-appointments-summary" className="mb-3 text-xl font-semibold">Reservaciones</h2>
        <dl className="divide-y divide-border border-y border-border">
          {Object.entries({
            "Próximas citas": data.upcoming, "Citas completadas": data.completed, "Citas canceladas": data.cancelled,
          }).map(([label, value]) => <div className="flex items-center justify-between gap-3 py-3" key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>)}
        </dl>
      </section>
    </>}
  </div>;
}

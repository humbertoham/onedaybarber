"use client";

import { useEffect, useState } from "react";
import { FiActivity, FiAlertTriangle, FiClipboard } from "react-icons/fi";
import type { AdminAuditLog } from "@/lib/types";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";

type AuditResponse = { items: AdminAuditLog[] };

const commonActions = [
  "APPOINTMENT_STATUS_UPDATED",
  "APPOINTMENT_CANCELLED_BY_ADMIN",
  "APPOINTMENT_MARKED_NO_SHOW",
  "PENALTY_CREATED",
  "PENALTY_MARKED_PAID",
  "PENALTY_WAIVED",
  "BOOKING_BLOCKED_BY_PENALTY",
  "BLOCKED_SLOT_CREATED",
  "BLOCKED_SLOT_DELETED",
  "BARBER_CREATED",
  "SERVICE_UPDATED",
  "BARBER_UPDATED",
  "BARBER_DELETED",
  "CANCELLATION_LINK_CREATED",
];

const ACTION_LABELS: Record<string, string> = {
  APPOINTMENT_STATUS_UPDATED: "Cita actualizada",
  APPOINTMENT_CANCELLED_BY_ADMIN: "Cita cancelada por admin",
  APPOINTMENT_MARKED_NO_SHOW: "Cita marcada como no-show",
  PENALTY_CREATED: "Penalización creada",
  PENALTY_MARKED_PAID: "Penalización pagada",
  PENALTY_WAIVED: "Penalización condonada",
  BLOCKED_SLOT_CREATED: "Bloqueo creado",
  BLOCKED_SLOT_DELETED: "Bloqueo eliminado",
  BARBER_CREATED: "Barbero creado",
  SERVICE_UPDATED: "Servicio actualizado",
  BARBER_UPDATED: "Barbero actualizado",
  BARBER_DELETED: "Barbero eliminado",
  CANCELLATION_LINK_CREATED: "Link de cancelación creado",
};

function actionTone(action: string): StatusTone {
  if (action.includes("CANCELL")) return "danger";
  if (action.includes("NO_SHOW")) return "danger";
  if (action.includes("CREATED")) return "info";
  if (action.includes("PAID")) return "success";
  if (action.includes("WAIVED")) return "neutral";
  if (action.includes("UPDATED")) return "warning";
  if (action.includes("DELETED")) return "danger";
  return "brand";
}

function humanize(action: string) {
  return (
    ACTION_LABELS[action] ??
    action.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminAuditClient() {
  const [items, setItems] = useState<AdminAuditLog[]>([]);
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({ limit: "100" });
      if (action) query.set("action", action);
      if (entityType) query.set("entityType", entityType);
      const res = await fetch(`/api/admin/audit-logs?${query.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("No se pudo cargar auditoría.");
      const data = (await res.json()) as AuditResponse;
      setItems(data.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action, entityType]);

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
        title="Buscar eventos"
        description="Filtra por tipo de acción o entidad para auditar cambios específicos."
      >
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Acción
            <select className="input" value={action} onChange={(event) => setAction(event.target.value)}>
              <option value="">Todas</option>
              {commonActions.map((item) => (
                <option key={item} value={item}>{humanize(item)}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Entidad
            <input
              className="input"
              value={entityType}
              onChange={(event) => setEntityType(event.target.value)}
              placeholder="Appointment, CustomerPenalty, BlockedSlot…"
            />
          </label>
        </div>
      </SectionCard>

      <SectionCard
        kicker="Eventos"
        title="Línea de tiempo administrativa"
        description="Cambios recientes ordenados del más nuevo al más antiguo."
        bodyClassName="-mx-1"
      >
        {loading ? (
          <div className="rounded-2xl border border-stone-200 bg-cream/40 p-6 text-center text-sm text-neutral-500">
            Cargando eventos…
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<FiClipboard aria-hidden />}
            title="Sin eventos"
            description="No hay eventos para los filtros seleccionados."
          />
        ) : (
          <div className="table-wrap admin-scroll overflow-x-auto">
            <table className="min-w-[920px] w-full text-sm">
              <thead className="text-left text-[11px] font-bold uppercase tracking-[0.06em] text-neutral-500">
                <tr>
                  <th className="px-4 py-3.5">Fecha</th>
                  <th className="px-4 py-3.5">Acción</th>
                  <th className="px-4 py-3.5">Entidad</th>
                  <th className="px-4 py-3.5">Actor</th>
                  <th className="px-4 py-3.5">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="px-4 py-4 text-neutral-700">
                      <span className="block font-semibold text-neutral-900">
                        {formatDateTime(item.createdAt)}
                      </span>
                      <span className="text-xs text-neutral-400">{item.id.slice(0, 8)}</span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="flex items-center gap-2">
                        <span className="grid h-7 w-7 place-items-center rounded-lg bg-cream text-brand-dark">
                          <FiActivity aria-hidden />
                        </span>
                        <span className="grid">
                          <StatusBadge tone={actionTone(item.action)}>
                            {humanize(item.action)}
                          </StatusBadge>
                          <span className="mt-1 text-[11px] font-mono text-neutral-400">
                            {item.action}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-4 text-neutral-700">
                      <span className="rounded-lg bg-neutral-100 px-2 py-1 text-xs font-bold text-neutral-700">
                        {item.entityType}
                      </span>
                      <span className="ml-2 font-mono text-xs text-neutral-400">
                        {item.entityId.slice(0, 8)}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-neutral-700">
                      {item.actorId ? (
                        <span className="font-mono text-xs">{item.actorId.slice(0, 8)}</span>
                      ) : (
                        <span className="text-xs font-semibold text-neutral-400">Sistema</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {item.metadata ? (
                        <code className="block max-w-md overflow-hidden text-ellipsis whitespace-nowrap rounded-lg bg-cream/80 px-2 py-1 text-[11px] font-mono text-neutral-600">
                          {JSON.stringify(item.metadata).slice(0, 180)}
                        </code>
                      ) : (
                        <span className="text-xs text-neutral-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

export default AdminAuditClient;

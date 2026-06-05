"use client";

import { useEffect, useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiUsers } from "react-icons/fi";
import type { CustomerPenalty, CustomerPenaltyStatus } from "@/lib/types";
import { formatMXNFromCents } from "@/lib/utils";
import AdminWhatsAppActions from "@/components/admin/AdminWhatsAppActions";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";

type ListResponse<T> = { items: T[] };
type ResolutionTarget = {
  penalty: CustomerPenalty;
  nextStatus: "PAID" | "WAIVED";
};

const statuses: Array<{ value: CustomerPenaltyStatus; label: string }> = [
  { value: "PENDING", label: "Pendientes" },
  { value: "PAID", label: "Pagadas" },
  { value: "WAIVED", label: "Condonadas" },
];

const statusTone: Record<CustomerPenaltyStatus, StatusTone> = {
  PENDING: "warning",
  PAID: "success",
  WAIVED: "neutral",
};

const statusLabel: Record<CustomerPenaltyStatus, string> = {
  PENDING: "Pendiente",
  PAID: "Pagada",
  WAIVED: "Condonada",
};

async function responseError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  return data?.error ?? fallback;
}

export function AdminPenaltiesClient() {
  const [penalties, setPenalties] = useState<CustomerPenalty[]>([]);
  const [status, setStatus] = useState<CustomerPenaltyStatus | "">("PENDING");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [resolutionTarget, setResolutionTarget] = useState<ResolutionTarget | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      if (status) query.set("status", status);
      const res = await fetch(`/api/admin/customer-penalties?${query.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudieron cargar las penalizaciones."));
      }
      const data = (await res.json()) as ListResponse<CustomerPenalty>;
      setPenalties(data.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function updateStatus(
    id: string,
    nextStatus: CustomerPenaltyStatus,
    throwOnError = false
  ) {
    setSavingId(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/customer-penalties/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        throw new Error(await responseError(res, "No se pudo actualizar la penalización."));
      }
      setSuccess(
        nextStatus === "PAID"
          ? "Penalización marcada como pagada."
          : "Penalización condonada."
      );
      await load();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Error al guardar.";
      setError(message);
      if (throwOnError) throw new Error(message);
    } finally {
      setSavingId(null);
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
      {success && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
          <FiCheckCircle aria-hidden className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <SectionCard
        kicker="Filtros"
        title="Penalizaciones por no-show"
        description="Cuotas pendientes de $100 MXN. Marca pagada cuando el cliente liquide o condona si decides absorber el costo."
      >
        <label className="grid max-w-xs gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
          Estado
          <select
            className="input"
            value={status}
            onChange={(event) => setStatus(event.target.value as CustomerPenaltyStatus | "")}
          >
            <option value="">Todas</option>
            {statuses.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </SectionCard>

      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-neutral-500">
          Cargando clientes…
        </div>
      ) : penalties.length === 0 ? (
        <EmptyState
          icon={<FiUsers aria-hidden />}
          title="Sin penalizaciones"
          description={
            status === "PENDING"
              ? "No hay clientes con cuotas pendientes. Buen momento para enviar promociones de reagendamiento."
              : "No hay penalizaciones registradas para este filtro."
          }
        />
      ) : (
        <div className="table-wrap admin-scroll overflow-x-auto">
          <table className="min-w-[1040px] w-full text-sm">
            <thead className="text-left text-[11px] font-bold uppercase tracking-[0.06em] text-neutral-500">
              <tr>
                <th className="px-4 py-3.5">Cliente</th>
                <th className="px-4 py-3.5">Teléfono</th>
                <th className="px-4 py-3.5">Email</th>
                <th className="px-4 py-3.5">Cita</th>
                <th className="px-4 py-3.5">Motivo</th>
                <th className="px-4 py-3.5">Monto</th>
                <th className="px-4 py-3.5">Estado</th>
                <th className="px-4 py-3.5">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {penalties.map((penalty) => (
                <tr key={penalty.id} className="align-top">
                  <td className="px-4 py-4 font-bold text-neutral-950">
                    {penalty.customer?.fullName ?? "Cliente"}
                  </td>
                  <td className="px-4 py-4 text-neutral-700">
                    {penalty.customer?.phone ?? "—"}
                  </td>
                  <td className="px-4 py-4 text-neutral-700">
                    {penalty.customer?.email ?? "-"}
                  </td>
                  <td className="px-4 py-4 text-neutral-700">
                    {penalty.appointment
                      ? `${penalty.appointment.appointmentDate.slice(0, 10)} · ${penalty.appointment.startTime}`
                      : "Sin cita ligada"}
                  </td>
                  <td className="px-4 py-4 text-neutral-700">
                    {penalty.reason || "No-show"}
                  </td>
                  <td className="px-4 py-4">
                    <span className="rounded-lg bg-cream px-2 py-1 font-bold tabular-nums text-neutral-950">
                      {formatMXNFromCents(penalty.amountCents)}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge tone={statusTone[penalty.status]}>
                      {statusLabel[penalty.status]}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-4">
                    {penalty.customer ? (
                      <div className="mb-3">
                        <AdminWhatsAppActions
                          customer={penalty.customer}
                          penalty={penalty}
                          compact
                          onError={setError}
                        />
                      </div>
                    ) : null}
                    {penalty.status === "PENDING" ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn-primary min-h-0 rounded-xl px-3 py-2 text-xs"
                          disabled={savingId === penalty.id}
                          onClick={() => setResolutionTarget({ penalty, nextStatus: "PAID" })}
                        >
                          Marcar pagada
                        </button>
                        <button
                          type="button"
                          className="btn-outline min-h-0 rounded-xl px-3 py-2 text-xs"
                          disabled={savingId === penalty.id}
                          onClick={() => setResolutionTarget({ penalty, nextStatus: "WAIVED" })}
                        >
                          Condonar
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-neutral-400">
                        Resuelta
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(resolutionTarget)}
        title={
          resolutionTarget?.nextStatus === "PAID"
            ? "Marcar penalizacion pagada"
            : "Condonar penalizacion"
        }
        description={
          resolutionTarget?.nextStatus === "PAID" ? (
            <>
              <p>
                Marca como pagada la cuota de{" "}
                <b>{formatMXNFromCents(resolutionTarget.penalty.amountCents)}</b>
                {resolutionTarget.penalty.customer?.fullName
                  ? ` de ${resolutionTarget.penalty.customer.fullName}`
                  : ""}.
              </p>
              <p className="mt-2">Usa esta opcion solo cuando el cliente ya liquido.</p>
            </>
          ) : (
            <>
              <p>
                Condonar quita la penalizacion pendiente de{" "}
                <b>{formatMXNFromCents(resolutionTarget?.penalty.amountCents ?? 0)}</b>.
              </p>
              <p className="mt-2">
                El cliente podrá seguir reservando sin pagar esta cuota.
              </p>
            </>
          )
        }
        confirmLabel={resolutionTarget?.nextStatus === "PAID" ? "Marcar pagada" : "Condonar"}
        pendingLabel="Guardando..."
        destructive={resolutionTarget?.nextStatus === "WAIVED"}
        onClose={() => setResolutionTarget(null)}
        onConfirm={async () => {
          if (!resolutionTarget) return;
          await updateStatus(resolutionTarget.penalty.id, resolutionTarget.nextStatus, true);
        }}
      />

      {/* TODO Phase 6: add automatic reminders only if the business chooses an approved provider. */}
    </div>
  );
}

export default AdminPenaltiesClient;

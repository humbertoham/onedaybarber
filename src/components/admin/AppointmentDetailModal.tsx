"use client";

import { useEffect, useState } from "react";
import {
  FiCalendar,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiInfo,
  FiLink,
  FiMail,
  FiPhone,
  FiScissors,
  FiUser,
} from "react-icons/fi";
import type { AdminAuditLog, Appointment, AppointmentStatus } from "@/lib/types";
import { formatMXNFromCents } from "@/lib/utils";
import AdminWhatsAppActions from "@/components/admin/AdminWhatsAppActions";
import Modal from "@/components/ui/Modal";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";

type AppointmentDetailModalProps = {
  appointment: Appointment | null;
  onClose: () => void;
  onStatusChange?: (appointment: Appointment, status: AppointmentStatus) => Promise<void> | void;
  statusOptions?: AppointmentStatus[];
};

const statusLabels: Record<AppointmentStatus, string> = {
  PENDING: "Pendiente",
  PENDING_PAYMENT: "Pago pendiente",
  CONFIRMED: "Confirmada",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  NO_SHOW: "No-show",
};

const statusTone: Record<AppointmentStatus, StatusTone> = {
  PENDING: "warning",
  PENDING_PAYMENT: "info",
  CONFIRMED: "success",
  COMPLETED: "neutral",
  CANCELLED: "danger",
  NO_SHOW: "danger",
};

function humanizeAction(action: string) {
  return action.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function MetaRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof FiCalendar;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-stone-100 bg-white p-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cream text-brand-dark">
        <Icon aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-500">
          {label}
        </p>
        <p className="mt-0.5 break-words text-sm font-semibold text-neutral-900">
          {value}
        </p>
      </div>
    </div>
  );
}

export function AppointmentDetailModal({
  appointment,
  onClose,
  onStatusChange,
  statusOptions = [],
}: AppointmentDetailModalProps) {
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  useEffect(() => {
    if (!appointment) return;
    const currentAppointment = appointment;
    let mounted = true;
    async function loadAudit() {
      setLoadingAudit(true);
      const query = new URLSearchParams({
        entityType: "Appointment",
        entityId: currentAppointment.id,
        limit: "8",
      });
      const res = await fetch(`/api/admin/audit-logs?${query.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({ items: [] }))) as {
        items?: AdminAuditLog[];
      };
      if (mounted) {
        setAuditLogs(data.items ?? []);
        setLoadingAudit(false);
      }
    }
    loadAudit();
    return () => {
      mounted = false;
    };
  }, [appointment]);

  if (!appointment) return null;

  const pendingPenalty =
    appointment.penalties?.[0] ?? appointment.customer.penalties?.[0];

  return (
    <Modal
      open={Boolean(appointment)}
      title="Detalle de cita"
      description={`${appointment.appointmentDate.slice(0, 10)} · ${appointment.startTime}–${appointment.endTime}`}
      onClose={onClose}
      className="sm:max-w-3xl"
    >
      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-gradient-to-br from-brand-soft/50 via-white to-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-dark">
                  Cliente
                </p>
                <h3 className="mt-1.5 font-display text-xl font-bold text-neutral-950">
                  {appointment.customer.fullName}
                </h3>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-700">
                  <span className="inline-flex items-center gap-1.5">
                    <FiPhone aria-hidden className="text-neutral-400" />
                    {appointment.customer.phone}
                  </span>
                  {appointment.customer.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <FiMail aria-hidden className="text-neutral-400" />
                      {appointment.customer.email}
                    </span>
                  )}
                </div>
              </div>
              <StatusBadge tone={statusTone[appointment.status]}>
                {statusLabels[appointment.status]}
              </StatusBadge>
            </div>
          </section>

          <section className="grid gap-2 sm:grid-cols-2">
            <MetaRow
              icon={FiCalendar}
              label="Fecha"
              value={appointment.appointmentDate.slice(0, 10)}
            />
            <MetaRow
              icon={FiClock}
              label="Hora"
              value={`${appointment.startTime}–${appointment.endTime}`}
            />
            <MetaRow
              icon={FiScissors}
              label="Servicio"
              value={`${appointment.service.name} · ${appointment.service.durationMinutes} min`}
            />
            <MetaRow
              icon={FiUser}
              label="Barbero"
              value={appointment.barber.name}
            />
            <MetaRow
              icon={FiDollarSign}
              label="Precio"
              value={formatMXNFromCents(appointment.service.priceCents)}
            />
            <MetaRow
              icon={FiCreditCard}
              label="Pago"
              value={`${appointment.paymentMethod === "CASH" ? "Efectivo" : "Mercado Pago"} · ${appointment.paymentStatus}`}
            />
            <MetaRow
              icon={FiLink}
              label="Cancelación"
              value={appointment.hasCancellationToken ? "Enlace activo" : "Sin enlace activo"}
            />
            <MetaRow
              icon={FiInfo}
              label="Penalización"
              value={pendingPenalty ? formatMXNFromCents(pendingPenalty.amountCents) : "Sin pendientes"}
            />
          </section>

          {appointment.notes && (
            <section className="rounded-2xl border border-stone-200 bg-cream/40 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">
                Notas
              </p>
              <p className="mt-2 text-sm leading-6 text-neutral-700">
                {appointment.notes}
              </p>
            </section>
          )}

          <section className="rounded-2xl border border-stone-200 p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">
              Historial / Auditoría
            </p>
            {loadingAudit ? (
              <p className="mt-3 text-sm text-neutral-500">Cargando eventos…</p>
            ) : auditLogs.length === 0 ? (
              <p className="mt-3 text-sm text-neutral-500">Sin eventos recientes.</p>
            ) : (
              <ol className="relative mt-3 grid gap-3 border-l border-stone-200 pl-4">
                {auditLogs.map((log) => (
                  <li key={log.id} className="relative">
                    <span
                      aria-hidden
                      className="absolute -left-[1.15rem] top-2 grid h-3 w-3 place-items-center rounded-full bg-brand"
                    />
                    <p className="text-sm font-bold text-neutral-950">
                      {humanizeAction(log.action)}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {new Date(log.createdAt).toLocaleString("es-MX")}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-stone-200 bg-gradient-to-br from-emerald-50 via-white to-white p-4">
            <p className="text-sm font-bold text-emerald-800">WhatsApp manual</p>
            <p className="mt-1.5 text-xs leading-5 text-neutral-600">
              Se abre WhatsApp con el mensaje listo. El envío siempre es manual.
            </p>
            <div className="mt-3">
              <AdminWhatsAppActions appointment={appointment} compact />
            </div>
          </section>

          {statusOptions.length > 0 && onStatusChange && (
            <section className="rounded-2xl border border-stone-200 p-4">
              <p className="text-sm font-bold text-neutral-950">Cambiar estado</p>
              <div className="mt-3 grid gap-2">
                {statusOptions.map((status) => (
                  <button
                    key={status}
                    type="button"
                    className="btn-outline min-h-0 rounded-xl px-3 py-2 text-xs"
                    onClick={() => onStatusChange(appointment, status)}
                  >
                    {statusLabels[status]}
                  </button>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </Modal>
  );
}

export default AppointmentDetailModal;

import type { ReactNode } from "react";
import { FiPhone } from "react-icons/fi";
import type { Appointment } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";

type AppointmentsTableProps = {
  appointments: Appointment[];
  action?: (appointment: Appointment) => ReactNode;
};

const statusLabels: Record<Appointment["status"], string> = {
  PENDING: "Pendiente",
  PENDING_PAYMENT: "Pago pendiente",
  CONFIRMED: "Confirmada",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  NO_SHOW: "No-show",
};

const paymentStatusLabels: Record<Appointment["paymentStatus"], string> = {
  UNPAID: "Sin pagar",
  PENDING: "Pendiente",
  PAID: "Pagado",
  FAILED: "Fallido",
  EXPIRED: "Expirado",
  REFUNDED: "Reembolsado",
};

const statusTone: Record<Appointment["status"], StatusTone> = {
  PENDING: "warning",
  PENDING_PAYMENT: "info",
  CONFIRMED: "success",
  COMPLETED: "neutral",
  CANCELLED: "danger",
  NO_SHOW: "danger",
};

const paymentTone: Record<Appointment["paymentStatus"], StatusTone> = {
  UNPAID: "neutral",
  PENDING: "info",
  PAID: "success",
  FAILED: "danger",
  EXPIRED: "neutral",
  REFUNDED: "purple",
};

function formatDate(value: string) {
  try {
    return new Date(`${value.slice(0, 10)}T00:00:00.000Z`).toLocaleDateString("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return value.slice(0, 10);
  }
}

export function AppointmentsTable({ appointments, action }: AppointmentsTableProps) {
  return (
    <div className="table-wrap admin-scroll overflow-x-auto">
      <table className="min-w-[1120px] w-full text-sm">
        <thead className="text-left text-[11px] font-bold uppercase tracking-[0.06em] text-neutral-500">
          <tr>
            <th className="px-4 py-3.5">Fecha</th>
            <th className="px-4 py-3.5">Hora</th>
            <th className="px-4 py-3.5">Cliente</th>
            <th className="px-4 py-3.5">Teléfono</th>
            <th className="px-4 py-3.5">Servicio</th>
            <th className="px-4 py-3.5">Barbero</th>
            <th className="px-4 py-3.5">Estado</th>
            <th className="px-4 py-3.5">Pago</th>
            <th className="px-4 py-3.5">Cancelación</th>
            <th className="px-4 py-3.5">Bloqueo</th>
            {action && <th className="px-4 py-3.5">Acciones</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {appointments.map((appointment) => {
            const hasPendingPenalty =
              (appointment.penalties?.length ?? 0) > 0 ||
              (appointment.customer.penalties?.length ?? 0) > 0;

            return (
              <tr key={appointment.id} className="align-top">
                <td className="px-4 py-4">
                  <span className="font-bold text-neutral-950">
                    {formatDate(appointment.appointmentDate)}
                  </span>
                </td>
                <td className="px-4 py-4">
                  <span className="inline-flex items-center rounded-lg bg-cream px-2 py-1 font-bold tabular-nums text-neutral-950">
                    {appointment.startTime}
                  </span>
                  <span className="ml-1 text-xs text-neutral-400">– {appointment.endTime}</span>
                </td>
                <td className="px-4 py-4">
                  <p className="font-bold text-neutral-950">{appointment.customer.fullName}</p>
                  {appointment.customer.email && (
                    <p className="mt-0.5 text-xs text-neutral-500">{appointment.customer.email}</p>
                  )}
                </td>
                <td className="px-4 py-4">
                  <a
                    href={buildWhatsAppUrl(appointment.customer.phone, "")}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                  >
                    <FiPhone aria-hidden />
                    {appointment.customer.phone}
                  </a>
                </td>
                <td className="px-4 py-4 text-neutral-700">
                  <p className="font-semibold">{appointment.service.name}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {appointment.service.durationMinutes} min
                  </p>
                </td>
                <td className="px-4 py-4 text-neutral-700">{appointment.barber.name}</td>
                <td className="px-4 py-4">
                  <StatusBadge tone={statusTone[appointment.status]}>
                    {statusLabels[appointment.status]}
                  </StatusBadge>
                </td>
                <td className="px-4 py-4">
                  <div className="grid gap-1">
                    <span className="text-xs text-neutral-500">
                      {appointment.paymentMethod === "CASH" ? "Efectivo" : "Mercado Pago"}
                    </span>
                    <StatusBadge tone={paymentTone[appointment.paymentStatus]}>
                      {paymentStatusLabels[appointment.paymentStatus]}
                    </StatusBadge>
                  </div>
                </td>
                <td className="px-4 py-4">
                  {appointment.hasCancellationToken ? (
                    <StatusBadge tone="success">Enlace activo</StatusBadge>
                  ) : (
                    <StatusBadge tone="neutral">Sin enlace</StatusBadge>
                  )}
                </td>
                <td className="px-4 py-4">
                  {hasPendingPenalty ? (
                    <StatusBadge tone="danger">Penalización</StatusBadge>
                  ) : (
                    <span className="text-xs font-semibold text-neutral-400">—</span>
                  )}
                </td>
                {action && <td className="px-4 py-4">{action(appointment)}</td>}
              </tr>
            );
          })}
          {appointments.length === 0 && (
            <tr>
              <td
                colSpan={action ? 11 : 10}
                className="px-4 py-12 text-center text-sm text-neutral-500"
              >
                No hay citas con estos filtros. Prueba otra fecha, estado o búsqueda.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default AppointmentsTable;

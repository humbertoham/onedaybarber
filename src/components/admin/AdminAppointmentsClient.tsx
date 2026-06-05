"use client";

import { FormEvent, useEffect, useState } from "react";
import { FiAlertTriangle, FiFilter, FiPlus, FiSearch } from "react-icons/fi";
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  PaymentMethod,
  PaymentStatus,
  Service,
} from "@/lib/types";
import { cn, getTodayInputValue } from "@/lib/utils";
import AdminWhatsAppActions from "@/components/admin/AdminWhatsAppActions";
import AppointmentDetailModal from "@/components/admin/AppointmentDetailModal";
import AppointmentsTable from "@/components/admin/AppointmentsTable";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";

type ListResponse<T> = { items: T[] };
type StatusConfirmation = {
  appointment: Appointment;
  nextStatus: AppointmentStatus;
  title: string;
  description: string;
  confirmLabel: string;
  destructive: boolean;
};

const statuses: Array<{ value: AppointmentStatus; label: string }> = [
  { value: "PENDING", label: "Pendiente" },
  { value: "PENDING_PAYMENT", label: "Pago pendiente" },
  { value: "CONFIRMED", label: "Confirmada" },
  { value: "COMPLETED", label: "Completada" },
  { value: "CANCELLED", label: "Cancelada" },
  { value: "NO_SHOW", label: "No-show" },
];

const allowedTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED", "NO_SHOW"],
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

const paymentMethods: Array<{ value: PaymentMethod; label: string }> = [
  { value: "CASH", label: "Efectivo" },
  { value: "MERCADO_PAGO", label: "Mercado Pago" },
];

const paymentStatuses: Array<{ value: PaymentStatus; label: string }> = [
  { value: "UNPAID", label: "Sin pagar" },
  { value: "PENDING", label: "Pendiente" },
  { value: "PAID", label: "Pagado" },
  { value: "FAILED", label: "Fallido" },
  { value: "EXPIRED", label: "Expirado" },
  { value: "REFUNDED", label: "Reembolsado" },
];

const initialManualForm = {
  fullName: "",
  phone: "",
  email: "",
  notes: "",
  serviceId: "",
  barberId: "",
  date: "",
  time: "",
};

function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

async function readApiError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
  return data?.message ?? data?.error ?? fallback;
}

const QUICK_FILTERS: Array<[string, string]> = [
  ["today", "Hoy"],
  ["tomorrow", "Mañana"],
  ["week", "Esta semana"],
  ["PENDING", "Pendientes"],
  ["PENDING_PAYMENT", "Pago pendiente"],
  ["CONFIRMED", "Confirmadas"],
  ["NO_SHOW", "No-show"],
  ["CANCELLED", "Canceladas"],
];

export function AdminAppointmentsClient() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [date, setDate] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [status, setStatus] = useState("");
  const [barberId, setBarberId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [search, setSearch] = useState("");
  const [activeQuick, setActiveQuick] = useState<string>("");
  const [manualForm, setManualForm] = useState(initialManualForm);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [statusConfirmation, setStatusConfirmation] = useState<StatusConfirmation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      if (date) query.set("date", date);
      if (!date && dateFrom) query.set("dateFrom", dateFrom);
      if (!date && dateTo) query.set("dateTo", dateTo);
      if (status) query.set("status", status);
      if (barberId) query.set("barberId", barberId);
      if (paymentMethod) query.set("paymentMethod", paymentMethod);
      if (paymentStatus) query.set("paymentStatus", paymentStatus);
      if (search.trim()) query.set("search", search.trim());

      const [appointmentsRes, servicesRes, barbersRes] = await Promise.all([
        fetch(`/api/admin/appointments?${query.toString()}`, { cache: "no-store" }),
        fetch("/api/services", { cache: "no-store" }),
        fetch("/api/barbers", { cache: "no-store" }),
      ]);
      if (!appointmentsRes.ok) {
        throw new Error(await readApiError(appointmentsRes, "No se pudieron cargar las citas."));
      }
      if (!servicesRes.ok) {
        throw new Error(await readApiError(servicesRes, "No se pudieron cargar los servicios."));
      }
      if (!barbersRes.ok) {
        throw new Error(await readApiError(barbersRes, "No se pudieron cargar los barberos."));
      }

      const appointmentsData = (await appointmentsRes.json()) as ListResponse<Appointment>;
      const servicesData = (await servicesRes.json()) as ListResponse<Service>;
      const barbersData = (await barbersRes.json()) as ListResponse<Barber>;
      setAppointments(appointmentsData.items);
      setServices(servicesData.items);
      setBarbers(barbersData.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Error al cargar.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, dateFrom, dateTo, status, barberId, paymentMethod, paymentStatus, search]);

  function clearDateRange() {
    setDateFrom("");
    setDateTo("");
  }

  function applyQuickFilter(kind: string) {
    setActiveQuick(kind);
    const today = getTodayInputValue();
    if (kind === "today") {
      setDate(today);
      clearDateRange();
      return;
    }
    if (kind === "tomorrow") {
      setDate(addDays(today, 1));
      clearDateRange();
      return;
    }
    if (kind === "week") {
      setDate("");
      setDateFrom(today);
      setDateTo(addDays(today, 6));
      return;
    }
    setDate("");
    clearDateRange();
    setStatus(kind);
  }

  function requestStatusChange(appointment: Appointment, nextStatus: AppointmentStatus) {
    const confirmations: Partial<
      Record<AppointmentStatus, Omit<StatusConfirmation, "appointment" | "nextStatus">>
    > = {
      CANCELLED: {
        title: "Cancelar cita",
        description: `Cancelar la cita de ${appointment.customer.fullName} liberara el horario ${appointment.startTime}.`,
        confirmLabel: "Cancelar cita",
        destructive: true,
      },
      NO_SHOW: {
        title: "Marcar no-show",
        description:
          "Esto registrara una penalizacion pendiente de $100 MXN para el cliente. Usalo solo si la persona no asistio.",
        confirmLabel: "Marcar no-show",
        destructive: true,
      },
      COMPLETED: {
        title: "Completar cita",
        description: "Marca la cita como atendida. Esta acción se guarda en el historial.",
        confirmLabel: "Completar cita",
        destructive: false,
      },
    };
    const confirmation = confirmations[nextStatus];
    if (confirmation) {
      setStatusConfirmation({ appointment, nextStatus, ...confirmation });
      return;
    }
    void updateStatus(appointment, nextStatus);
  }

  async function updateStatus(
    appointment: Appointment,
    nextStatus: AppointmentStatus,
    throwOnError = false
  ) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        throw new Error(await readApiError(res, "No se pudo actualizar el estado."));
      }
      await load();
      setSelectedAppointment(null);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Error al guardar.";
      setError(message);
      if (throwOnError) throw new Error(message);
    } finally {
      setSaving(false);
    }
  }

  async function createManualAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: manualForm.serviceId,
          barberId: manualForm.barberId,
          date: manualForm.date,
          time: manualForm.time,
          customer: {
            fullName: manualForm.fullName,
            phone: manualForm.phone,
            email: manualForm.email,
            notes: manualForm.notes,
          },
          notes: manualForm.notes,
          paymentMethod: "CASH",
        }),
      });
      if (!res.ok) {
        throw new Error(await readApiError(res, "No se pudo crear la cita. Revisa disponibilidad."));
      }
      setManualForm(initialManualForm);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Error al guardar.");
    } finally {
      setSaving(false);
    }
  }

  function clearAll() {
    setDate("");
    clearDateRange();
    setStatus("");
    setBarberId("");
    setPaymentMethod("");
    setPaymentStatus("");
    setSearch("");
    setActiveQuick("");
  }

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
        title="Encuentra una cita"
        description="Combina filtros rápidos con búsqueda por cliente para acotar resultados."
        action={
          <button type="button" className="btn-ghost h-9 rounded-xl text-xs" onClick={clearAll}>
            Limpiar filtros
          </button>
        }
      >
        <div className="flex flex-wrap gap-2">
          {QUICK_FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={cn("chip", activeQuick === value && "chip-active")}
              onClick={() => applyQuickFilter(value)}
            >
              <FiFilter aria-hidden className="text-[0.85rem]" />
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-7">
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Fecha
            <input
              className="input"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                clearDateRange();
                setActiveQuick("");
              }}
            />
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Estado
            <select className="input" value={status} onChange={(event) => { setStatus(event.target.value); setActiveQuick(""); }}>
              <option value="">Todos</option>
              {statuses.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Barbero
            <select className="input" value={barberId} onChange={(event) => setBarberId(event.target.value)}>
              <option value="">Todos</option>
              {barbers.map((barber) => (
                <option key={barber.id} value={barber.id}>{barber.name}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Método
            <select className="input" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
              <option value="">Todos</option>
              {paymentMethods.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Pago
            <select className="input" value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)}>
              <option value="">Todos</option>
              {paymentStatuses.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-xs font-bold uppercase tracking-wide text-neutral-500 xl:col-span-2">
            Buscar cliente
            <span className="relative block">
              <FiSearch aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                className="input pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nombre o teléfono"
              />
            </span>
          </label>
        </div>
      </SectionCard>

      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-neutral-500">
          Cargando citas…
        </div>
      ) : appointments.length === 0 ? (
        <EmptyState
          title="No hay citas con estos filtros"
          description="Limpia los filtros o ajusta la fecha para ver más resultados."
          action={
            <button type="button" className="btn-outline h-9 rounded-xl text-xs" onClick={clearAll}>
              Limpiar filtros
            </button>
          }
        />
      ) : (
        <AppointmentsTable
          appointments={appointments}
          action={(appointment) => {
            const next = allowedTransitions[appointment.status];
            return (
              <div className="grid min-w-72 gap-2">
                <AdminWhatsAppActions
                  appointment={appointment}
                  compact
                  onError={setError}
                  onActionComplete={load}
                />
                {next.length === 0 ? (
                  <span className="text-xs font-semibold text-neutral-400">Sin cambios de estado</span>
                ) : (
                  <select
                    className="input min-w-40"
                    defaultValue=""
                    disabled={saving}
                    onChange={(event) => {
                      const nextStatus = event.target.value as AppointmentStatus;
                      if (nextStatus) requestStatusChange(appointment, nextStatus);
                      event.currentTarget.value = "";
                    }}
                  >
                    <option value="">Cambiar estado…</option>
                    {next.map((value) => (
                      <option key={value} value={value}>
                        {statuses.find((item) => item.value === value)?.label ?? value}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  className="btn-primary min-h-0 rounded-xl px-3 py-2 text-xs"
                  onClick={() => setSelectedAppointment(appointment)}
                >
                  Ver detalle
                </button>
              </div>
            );
          }}
        />
      )}

      <SectionCard
        kicker="Crear manualmente"
        title="Cita manual"
        description="Registra una cita por teléfono o cliente presencial. Pago: efectivo."
      >
        <form onSubmit={createManualAppointment} className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Cliente
            <input className="input" placeholder="Nombre completo" required value={manualForm.fullName} onChange={(event) => setManualForm((current) => ({ ...current, fullName: event.target.value }))} />
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Teléfono
            <input className="input" placeholder="55 1234 5678" required value={manualForm.phone} onChange={(event) => setManualForm((current) => ({ ...current, phone: event.target.value }))} />
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Email (opcional)
            <input className="input" type="email" placeholder="cliente@correo.com" value={manualForm.email} onChange={(event) => setManualForm((current) => ({ ...current, email: event.target.value }))} />
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Notas (opcional)
            <input className="input" placeholder="Detalles del corte" value={manualForm.notes} onChange={(event) => setManualForm((current) => ({ ...current, notes: event.target.value }))} />
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Servicio
            <select className="input" required value={manualForm.serviceId} onChange={(event) => setManualForm((current) => ({ ...current, serviceId: event.target.value }))}>
              <option value="">Seleccionar</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>{service.name}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Barbero
            <select className="input" required value={manualForm.barberId} onChange={(event) => setManualForm((current) => ({ ...current, barberId: event.target.value }))}>
              <option value="">Seleccionar</option>
              {barbers.map((barber) => (
                <option key={barber.id} value={barber.id}>{barber.name}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Fecha
            <input className="input" type="date" required value={manualForm.date} onChange={(event) => setManualForm((current) => ({ ...current, date: event.target.value }))} />
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Hora
            <input className="input" type="time" required value={manualForm.time} onChange={(event) => setManualForm((current) => ({ ...current, time: event.target.value }))} />
          </label>
          <div className="md:col-span-2">
            <button className="btn-primary mt-2" disabled={saving}>
              <FiPlus aria-hidden /> {saving ? "Guardando…" : "Crear cita"}
            </button>
          </div>
        </form>
      </SectionCard>

      <AppointmentDetailModal
        appointment={selectedAppointment}
        onClose={() => setSelectedAppointment(null)}
        onStatusChange={requestStatusChange}
        statusOptions={selectedAppointment ? allowedTransitions[selectedAppointment.status] : []}
      />

      <ConfirmDialog
        open={Boolean(statusConfirmation)}
        title={statusConfirmation?.title ?? "Confirmar cambio"}
        description={statusConfirmation?.description ?? ""}
        confirmLabel={statusConfirmation?.confirmLabel ?? "Confirmar"}
        pendingLabel="Guardando..."
        destructive={statusConfirmation?.destructive ?? true}
        onClose={() => setStatusConfirmation(null)}
        onConfirm={async () => {
          if (!statusConfirmation) return;
          await updateStatus(
            statusConfirmation.appointment,
            statusConfirmation.nextStatus,
            true
          );
        }}
      />
    </div>
  );
}

export default AdminAppointmentsClient;

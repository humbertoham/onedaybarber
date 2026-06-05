"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FiBarChart2,
  FiCalendar,
  FiDownload,
  FiDollarSign,
  FiRefreshCw,
  FiScissors,
  FiTrendingUp,
  FiUserCheck,
  FiUsers,
  FiXCircle,
} from "react-icons/fi";
import type { AppointmentStatus, PaymentMethod } from "@/lib/types";
import { formatMXNFromCents, getTodayInputValue } from "@/lib/utils";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminStatCard, { type StatTone } from "@/components/admin/AdminStatCard";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";

type FilterOption = { id: string; name: string };

type AnalyticsReport = {
  range: { start: string; end: string };
  summary: {
    total: number;
    completed: number;
    confirmed: number;
    pending: number;
    pendingPayment: number;
    cancelled: number;
    noShows: number;
    estimatedRevenueCents: number;
    projectedRevenueCents: number;
    completedRevenueCents: number;
    confirmedPaidRevenueCents: number;
    pendingPenalties: number;
    newCustomers: number;
    recurrentCustomers: number;
    ticketAverageCents: number;
  };
  appointmentsByDay: Array<{ date: string; count: number }>;
  revenueByDay: Array<{ date: string; revenueCents: number }>;
  topServices: Array<{
    serviceId: string;
    name: string;
    appointmentCount: number;
    estimatedRevenueCents: number;
    averagePriceCents: number;
  }>;
  barberPerformance: Array<{
    barberId: string;
    name: string;
    appointmentCount: number;
    completed: number;
    cancelled: number;
    noShows: number;
    estimatedRevenueCents: number;
  }>;
  paymentBreakdown: {
    cash: number;
    mercadoPago: number;
    paid: number;
    pendingPayment: number;
  };
  noShowPenaltyStats: {
    noShowCount: number;
    pendingPenaltyCount: number;
    paidPenaltyCount: number;
    waivedPenaltyCount: number;
    pendingAmountCents: number;
  };
  frequentCustomers: Array<{
    customerId: string;
    name: string;
    phone: string;
    appointmentCount: number;
    lastAppointmentDate: string;
    noShowCount: number;
  }>;
};

type OptionsResponse = { items: FilterOption[] };

const presets = [
  { value: "today", label: "Hoy" },
  { value: "week", label: "Esta semana" },
  { value: "month", label: "Este mes" },
  { value: "last-month", label: "Mes pasado" },
  { value: "custom", label: "Rango personalizado" },
];

const statusOptions: Array<{ value: "" | AppointmentStatus; label: string }> = [
  { value: "", label: "Todos los estados" },
  { value: "PENDING", label: "Pendientes" },
  { value: "PENDING_PAYMENT", label: "Pago pendiente" },
  { value: "CONFIRMED", label: "Confirmadas" },
  { value: "COMPLETED", label: "Completadas" },
  { value: "CANCELLED", label: "Canceladas" },
  { value: "NO_SHOW", label: "No-shows" },
];

const paymentOptions: Array<{ value: "" | PaymentMethod; label: string }> = [
  { value: "", label: "Todos los pagos" },
  { value: "CASH", label: "Efectivo" },
  { value: "MERCADO_PAGO", label: "Mercado Pago" },
];

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
  });
}

function percent(value: number, max: number) {
  if (max <= 0) return 0;
  return Math.max(4, Math.round((value / max) * 100));
}

export function AdminAnalyticsClient() {
  const [preset, setPreset] = useState("month");
  const [dateFrom, setDateFrom] = useState(getTodayInputValue());
  const [dateTo, setDateTo] = useState(getTodayInputValue());
  const [barberId, setBarberId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [status, setStatus] = useState("");
  const [barbers, setBarbers] = useState<FilterOption[]>([]);
  const [services, setServices] = useState<FilterOption[]>([]);
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams({ preset });
    if (preset === "custom") {
      params.set("dateFrom", dateFrom);
      params.set("dateTo", dateTo);
    }
    if (barberId) params.set("barberId", barberId);
    if (serviceId) params.set("serviceId", serviceId);
    if (paymentMethod) params.set("paymentMethod", paymentMethod);
    if (status) params.set("status", status);
    return params;
  }, [barberId, dateFrom, dateTo, paymentMethod, preset, serviceId, status]);

  useEffect(() => {
    let mounted = true;
    async function loadOptions() {
      try {
        const [barberRes, serviceRes] = await Promise.all([
          fetch("/api/admin/barbers", { cache: "no-store" }),
          fetch("/api/admin/services", { cache: "no-store" }),
        ]);
        if (!barberRes.ok || !serviceRes.ok) return;
        const barberData = (await barberRes.json()) as OptionsResponse;
        const serviceData = (await serviceRes.json()) as OptionsResponse;
        if (!mounted) return;
        setBarbers(barberData.items);
        setServices(serviceData.items);
      } catch {
        // Filters can still work with free ids from URL/API even if options fail.
      }
    }
    loadOptions();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadReport() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/admin/analytics?${query.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("No se pudieron cargar las analiticas.");
        const data = (await res.json()) as AnalyticsReport;
        if (!mounted) return;
        setReport(data);
      } catch (loadError) {
        if (!mounted) return;
        setError(loadError instanceof Error ? loadError.message : "Error al cargar.");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadReport();
    return () => {
      mounted = false;
    };
  }, [query]);

  const cards = buildCards(report);

  return (
    <>
      <AdminHeader
        kicker="Analiticas"
        title="Rendimiento del negocio"
        description="Metricas para entender citas, ingresos, barberos, servicios, pagos, no-shows y clientes frecuentes."
        meta={
          report ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-700 backdrop-blur">
              <FiCalendar aria-hidden />
              {report.range.start} al {report.range.end}
            </span>
          ) : null
        }
        action={
          <a
            href={`/api/admin/analytics/export?${query.toString()}`}
            className="btn-primary"
          >
            <FiDownload aria-hidden />
            Exportar CSV
          </a>
        }
      />

      <SectionCard
        kicker="Filtros"
        title="Periodo y segmentacion"
        description="Filtra por fecha, barbero, servicio, metodo de pago o estado de cita."
      >
        <div className="grid gap-3 lg:grid-cols-5">
          <SelectField label="Rango" value={preset} onChange={setPreset}>
            {presets.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </SelectField>
          <SelectField label="Barbero" value={barberId} onChange={setBarberId}>
            <option value="">Todos</option>
            {barbers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Servicio" value={serviceId} onChange={setServiceId}>
            <option value="">Todos</option>
            {services.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Pago" value={paymentMethod} onChange={setPaymentMethod}>
            {paymentOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </SelectField>
          <SelectField label="Estado" value={status} onChange={setStatus}>
            {statusOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </SelectField>
        </div>
        {preset === "custom" && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <DateField label="Desde" value={dateFrom} onChange={setDateFrom} />
            <DateField label="Hasta" value={dateTo} onChange={setDateTo} />
          </div>
        )}
        <p className="mt-4 rounded-2xl border border-brand/20 bg-brand-soft/40 p-3 text-sm leading-6 text-neutral-700">
          Los ingresos en efectivo se consideran estimados hasta que la cita se
          marque como completada. Mercado Pago solo cuenta como ingreso pagado
          cuando el webhook confirma el pago.
        </p>
      </SectionCard>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-3xl border border-stone-200 bg-white p-8 text-sm font-bold text-neutral-600">
          <FiRefreshCw className="animate-spin text-brand-dark" aria-hidden />
          Cargando analiticas...
        </div>
      )}

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => (
              <AdminStatCard key={card.label} {...card} />
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <SectionCard
              kicker="Tendencia"
              title="Citas por dia"
              description="Volumen diario dentro del rango seleccionado."
            >
              <DayBars
                rows={report.appointmentsByDay.map((item) => ({
                  label: formatDate(item.date),
                  value: item.count,
                  display: String(item.count),
                }))}
              />
            </SectionCard>
            <SectionCard
              kicker="Ingresos"
              title="Ingresos estimados por dia"
              description="Incluye citas completadas y confirmadas segun reglas de pago."
            >
              <DayBars
                rows={report.revenueByDay.map((item) => ({
                  label: formatDate(item.date),
                  value: item.revenueCents,
                  display: formatMXNFromCents(item.revenueCents),
                }))}
              />
            </SectionCard>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <SectionCard
              kicker="Servicios"
              title="Servicios mas solicitados"
              bodyClassName="overflow-x-auto"
            >
              <DataTable
                empty="No hay servicios en este rango."
                headers={["Servicio", "Citas", "Ingreso estimado", "Precio prom."]}
                rows={report.topServices.map((item) => [
                  item.name,
                  String(item.appointmentCount),
                  formatMXNFromCents(item.estimatedRevenueCents),
                  formatMXNFromCents(item.averagePriceCents),
                ])}
              />
            </SectionCard>

            <SectionCard
              kicker="Barberos"
              title="Rendimiento por barbero"
              bodyClassName="overflow-x-auto"
            >
              <DataTable
                empty="No hay rendimiento registrado."
                headers={["Barbero", "Citas", "Completadas", "Canceladas", "No-shows", "Ingreso"]}
                rows={report.barberPerformance.map((item) => [
                  item.name,
                  String(item.appointmentCount),
                  String(item.completed),
                  String(item.cancelled),
                  String(item.noShows),
                  formatMXNFromCents(item.estimatedRevenueCents),
                ])}
              />
            </SectionCard>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <SectionCard kicker="Pagos" title="Metodos de pago">
              <MetricList
                rows={[
                  ["Efectivo", report.paymentBreakdown.cash],
                  ["Mercado Pago", report.paymentBreakdown.mercadoPago],
                  ["Pagados", report.paymentBreakdown.paid],
                  ["Pago pendiente", report.paymentBreakdown.pendingPayment],
                ]}
              />
            </SectionCard>

            <SectionCard kicker="No-shows" title="No-shows y sanciones">
              <MetricList
                rows={[
                  ["No-shows", report.noShowPenaltyStats.noShowCount],
                  ["Penalizaciones pendientes", report.noShowPenaltyStats.pendingPenaltyCount],
                  ["Penalizaciones pagadas", report.noShowPenaltyStats.paidPenaltyCount],
                  ["Condonadas", report.noShowPenaltyStats.waivedPenaltyCount],
                  [
                    "Monto pendiente",
                    formatMXNFromCents(report.noShowPenaltyStats.pendingAmountCents),
                  ],
                ]}
              />
              <Link
                href="/admin/clientes"
                className="mt-4 inline-flex text-sm font-bold text-brand-dark hover:underline"
              >
                Revisar clientes con penalizacion
              </Link>
            </SectionCard>

            <SectionCard
              kicker="Popularidad"
              title="Servicios por volumen"
              description="Barras simples, sin dependencia de graficas."
            >
              <RankBars
                rows={report.topServices.map((item) => ({
                  label: item.name,
                  value: item.appointmentCount,
                }))}
              />
            </SectionCard>
          </div>

          <SectionCard
            kicker="Clientes"
            title="Clientes frecuentes"
            bodyClassName="overflow-x-auto"
          >
            <DataTable
              empty="No hay clientes frecuentes en este rango."
              headers={["Cliente", "Telefono", "Citas", "Ultima cita", "No-shows"]}
              rows={report.frequentCustomers.map((item) => [
                item.name,
                item.phone,
                String(item.appointmentCount),
                item.lastAppointmentDate,
                String(item.noShowCount),
              ])}
            />
          </SectionCard>
        </>
      )}
    </>
  );
}

function buildCards(report: AnalyticsReport | null) {
  const dash = "—";
  const summary = report?.summary;
  return [
    stat("Citas totales", summary ? String(summary.total) : dash, "Reservas en el rango.", FiCalendar, "brand"),
    stat("Completadas", summary ? String(summary.completed) : dash, "Servicios finalizados.", FiUserCheck, "success"),
    stat("Confirmadas", summary ? String(summary.confirmed) : dash, "Citas aceptadas.", FiScissors, "info"),
    stat("Pendientes", summary ? String(summary.pending + summary.pendingPayment) : dash, "Por confirmar o pagar.", FiRefreshCw, "warning"),
    stat("Canceladas", summary ? String(summary.cancelled) : dash, "Citas canceladas.", FiXCircle, "neutral"),
    stat("No-shows", summary ? String(summary.noShows) : dash, "No asistieron.", FiXCircle, "danger"),
    stat("Ingresos estimados", summary ? formatMXNFromCents(summary.estimatedRevenueCents) : dash, "Completadas + proyectadas.", FiTrendingUp, "brand"),
    stat("Ingresos pagados", summary ? formatMXNFromCents(summary.confirmedPaidRevenueCents) : dash, "MP pagado + efectivo completado.", FiDollarSign, "success"),
    stat("Penalizaciones", summary ? String(summary.pendingPenalties) : dash, "Pendientes en el rango.", FiXCircle, "danger"),
    stat("Clientes nuevos", summary ? String(summary.newCustomers) : dash, "Perfil creado en el rango.", FiUsers, "info"),
    stat("Clientes recurrentes", summary ? String(summary.recurrentCustomers) : dash, "Clientes con historial.", FiUsers, "neutral"),
    stat("Ticket promedio", summary ? formatMXNFromCents(summary.ticketAverageCents) : dash, "Promedio de ingreso estimado.", FiBarChart2, "brand"),
  ];
}

function stat(
  label: string,
  value: string,
  helper: string,
  icon: typeof FiCalendar,
  tone: StatTone
) {
  return { label, value, helper, icon, tone };
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input h-11"
      >
        {children}
      </select>
    </label>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
        {label}
      </span>
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="input h-11"
      />
    </label>
  );
}

function DataTable({
  headers,
  rows,
  empty,
}: {
  headers: string[];
  rows: string[][];
  empty: string;
}) {
  if (rows.length === 0) {
    return <EmptyState title={empty} />;
  }
  return (
    <table className="min-w-full text-left text-sm">
      <thead>
        <tr className="border-b border-stone-200 text-[10px] uppercase tracking-[0.14em] text-neutral-500">
          {headers.map((header) => (
            <th key={header} className="whitespace-nowrap px-3 py-2 font-bold">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="border-b border-stone-100 last:border-0">
            {row.map((cell, cellIndex) => (
              <td
                key={`${index}-${cellIndex}`}
                className="whitespace-nowrap px-3 py-3 font-semibold text-neutral-700"
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MetricList({ rows }: { rows: Array<[string, string | number]> }) {
  return (
    <ul className="grid gap-2">
      {rows.map(([label, value]) => (
        <li
          key={label}
          className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-cream/40 px-3 py-2 text-sm"
        >
          <span className="font-semibold text-neutral-600">{label}</span>
          <span className="font-display text-lg font-bold text-neutral-950">{value}</span>
        </li>
      ))}
    </ul>
  );
}

function DayBars({ rows }: { rows: Array<{ label: string; value: number; display: string }> }) {
  const max = Math.max(...rows.map((row) => row.value), 0);
  if (rows.every((row) => row.value === 0)) {
    return <EmptyState title="Sin datos en este rango." />;
  }
  return (
    <div className="grid gap-2">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[5.5rem_1fr_5rem] items-center gap-3 text-sm">
          <span className="font-semibold text-neutral-500">{row.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-stone-100">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-brand-light to-brand"
              style={{ width: `${percent(row.value, max)}%` }}
            />
          </span>
          <span className="text-right font-bold text-neutral-900">{row.display}</span>
        </div>
      ))}
    </div>
  );
}

function RankBars({ rows }: { rows: Array<{ label: string; value: number }> }) {
  const max = Math.max(...rows.map((row) => row.value), 0);
  if (rows.length === 0) {
    return <EmptyState title="Sin datos en este rango." />;
  }
  return (
    <div className="grid gap-3">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="truncate font-bold text-neutral-700">{row.label}</span>
            <span className="text-neutral-500">{row.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-neutral-950"
              style={{ width: `${percent(row.value, max)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default AdminAnalyticsClient;

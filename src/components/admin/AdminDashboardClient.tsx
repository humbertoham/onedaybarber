"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FiAlertTriangle,
  FiArrowRight,
  FiBarChart2,
  FiCalendar,
  FiClipboard,
  FiClock,
  FiDollarSign,
  FiPlus,
  FiScissors,
  FiUsers,
} from "react-icons/fi";
import type { AdminAuditLog, Appointment } from "@/lib/types";
import { BUSINESS_TIME_ZONE } from "@/lib/constants";
import { formatMXNFromCents } from "@/lib/utils";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminStatCard, { type StatTone } from "@/components/admin/AdminStatCard";
import AppointmentsTable from "@/components/admin/AppointmentsTable";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";

type CountRow = { id: string; name: string; count: number };

type DashboardStats = {
  today: number;
  confirmedToday: number;
  pending: number;
  pendingPayment: number;
  confirmed: number;
  completedThisMonth: number;
  blockedToday: number;
  noShowsThisMonth: number;
  pendingPenalties: number;
  estimatedRevenueTodayCents: number;
  estimatedRevenueMonthCents: number;
  servicesMostBookedThisMonth: CountRow[];
  barberAppointmentCountThisMonth: CountRow[];
  paymentMethodSplit: Array<{ method: string; label: string; count: number }>;
};

type AppointmentsResponse = { items: Appointment[] };
type AuditResponse = { items: AdminAuditLog[] };

const quickActions = [
  { href: "/admin/agenda", label: "Abrir agenda diaria", description: "Vista operativa del día", icon: FiCalendar },
  { href: "/admin/analytics", label: "Ver analiticas", description: "Ingresos, clientes y servicios", icon: FiBarChart2 },
  { href: "/admin/calendario", label: "Calendario semanal", description: "Vista por día", icon: FiCalendar },
  { href: "/admin/horarios", label: "Bloquear horario", description: "Walk-in / descanso", icon: FiClock },
  { href: "/admin/citas", label: "Crear cita manual", description: "Cliente sin reserva online", icon: FiPlus },
  { href: "/admin/clientes", label: "Resolver penalizaciones", description: "Cobro o condonación", icon: FiUsers },
];

function formatRelative(date: Date) {
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `hace ${days} d`;
  return date.toLocaleDateString("es-MX");
}

function humanizeAction(action: string) {
  return action.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export function AdminDashboardClient() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [statsRes, appointmentsRes, auditRes] = await Promise.all([
          fetch("/api/admin/dashboard", { cache: "no-store" }),
          fetch("/api/admin/appointments", { cache: "no-store" }),
          fetch("/api/admin/audit-logs?limit=8", { cache: "no-store" }),
        ]);
        if (!statsRes.ok || !appointmentsRes.ok || !auditRes.ok) {
          throw new Error("No se pudo cargar el panel administrativo.");
        }
        const nextStats = (await statsRes.json()) as DashboardStats;
        const appointmentData = (await appointmentsRes.json()) as AppointmentsResponse;
        const auditData = (await auditRes.json()) as AuditResponse;
        if (!mounted) return;
        setStats(nextStats);
        setAppointments(appointmentData.items.slice(0, 8));
        setAuditLogs(auditData.items);
      } catch (loadError) {
        if (!mounted) return;
        setError(loadError instanceof Error ? loadError.message : "Error al cargar.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, []);

  const cards: Array<{
    label: string;
    value: string;
    helper: string;
    icon: typeof FiCalendar;
    tone: StatTone;
  }> = [
    {
      label: "Citas de hoy",
      value: stats ? String(stats.today) : "–",
      helper: "Total registrado para el día.",
      icon: FiCalendar,
      tone: "brand",
    },
    {
      label: "Confirmadas hoy",
      value: stats ? String(stats.confirmedToday) : "–",
      helper: "Citas listas para atender.",
      icon: FiScissors,
      tone: "success",
    },
    {
      label: "Pendientes",
      value: stats ? String(stats.pending) : "–",
      helper: "Reservas por revisar.",
      icon: FiClock,
      tone: "warning",
    },
    {
      label: "Pago pendiente",
      value: stats ? String(stats.pendingPayment) : "–",
      helper: "Mercado Pago o pagos por confirmar.",
      icon: FiDollarSign,
      tone: "info",
    },
    {
      label: "Completadas mes",
      value: stats ? String(stats.completedThisMonth) : "-",
      helper: "Servicios finalizados este mes.",
      icon: FiClipboard,
      tone: "success",
    },
    {
      label: "No-shows del mes",
      value: stats ? String(stats.noShowsThisMonth) : "–",
      helper: "Citas marcadas como no-show.",
      icon: FiAlertTriangle,
      tone: "danger",
    },
    {
      label: "Penalizaciones",
      value: stats ? String(stats.pendingPenalties) : "–",
      helper: "Clientes con bloqueo o cuota pendiente.",
      icon: FiUsers,
      tone: "neutral",
    },
    {
      label: "Ingreso hoy",
      value: stats ? formatMXNFromCents(stats.estimatedRevenueTodayCents) : "–",
      helper: "Estimado, no contable.",
      icon: FiBarChart2,
      tone: "brand",
    },
    {
      label: "Ingreso del mes",
      value: stats ? formatMXNFromCents(stats.estimatedRevenueMonthCents) : "–",
      helper: "Confirmadas/completadas; MP solo pagadas.",
      icon: FiDollarSign,
      tone: "success",
    },
  ];

  const todayLabel = new Date().toLocaleDateString("es-MX", {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <>
      <AdminHeader
        title="Resumen operativo"
        description="Panel operativo para citas, agenda, pagos, bloqueos, penalizaciones y actividad diaria de ONE DAY Barbería."
        meta={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-700 backdrop-blur">
            <FiCalendar aria-hidden />
            {todayLabel}
          </span>
        }
        action={
          <Link href="/admin/agenda" className="btn-primary">
            <FiPlus aria-hidden />
            Agenda de hoy
          </Link>
        }
      />

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((stat) => (
          <AdminStatCard key={stat.label} {...stat} />
        ))}
      </div>

      {stats && (
        <div className="grid gap-5 xl:grid-cols-3">
          <SectionCard
            kicker="Top servicios"
            title="Servicios más pedidos"
            description="Ranking del mes en curso."
          >
            {stats.servicesMostBookedThisMonth.length === 0 ? (
              <EmptyState title="Sin citas este mes." description="Aún no hay servicios reservados en el periodo." />
            ) : (
              <ul className="grid gap-2.5">
                {stats.servicesMostBookedThisMonth.map((item, index) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 transition hover:border-stone-200 hover:bg-cream/60"
                  >
                    <span className="flex min-w-0 items-center gap-3 text-sm">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-soft text-xs font-bold text-brand-dark">
                        {index + 1}
                      </span>
                      <span className="truncate font-semibold text-neutral-700">
                        {item.name}
                      </span>
                    </span>
                    <span className="rounded-full bg-neutral-900 px-3 py-1 text-xs font-bold text-white">
                      {item.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            kicker="Equipo"
            title="Citas por barbero"
            description="Carga de trabajo del mes."
          >
            {stats.barberAppointmentCountThisMonth.length === 0 ? (
              <EmptyState title="Sin citas este mes." description="Aún no hay carga registrada por barbero." />
            ) : (
              <ul className="grid gap-2.5">
                {stats.barberAppointmentCountThisMonth.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 transition hover:border-stone-200 hover:bg-cream/60"
                  >
                    <span className="truncate text-sm font-semibold text-neutral-700">
                      {item.name}
                    </span>
                    <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-dark">
                      {item.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            kicker="Pagos"
            title="Método de pago"
            description="Distribución del periodo actual."
          >
            <ul className="grid gap-2.5">
              {stats.paymentMethodSplit.map((item) => (
                <li
                  key={item.method}
                  className="flex items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 transition hover:border-stone-200 hover:bg-cream/60"
                >
                  <span className="text-sm font-semibold text-neutral-700">
                    {item.label}
                  </span>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-700">
                    {item.count}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-xl bg-cream/70 px-3 py-2 text-xs font-semibold text-neutral-500">
              Horarios bloqueados hoy: <span className="text-neutral-900">{stats.blockedToday}</span>
            </p>
          </SectionCard>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <SectionCard
          kicker="Actividad reciente"
          title="Citas recientes"
          description="Las últimas 8 citas registradas, en orden cronológico."
          action={
            <Link href="/admin/citas" className="btn-outline h-9 rounded-xl text-xs">
              Ver todas <FiArrowRight aria-hidden />
            </Link>
          }
          bodyClassName="-mx-1 overflow-x-auto admin-scroll"
        >
          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-cream/40 p-6 text-center text-sm text-neutral-500">
              Cargando citas…
            </div>
          ) : appointments.length === 0 ? (
            <EmptyState
              title="Aún no hay citas"
              description="Cuando los clientes reserven o crees una cita manual aparecerán aquí."
            />
          ) : (
            <AppointmentsTable appointments={appointments} />
          )}
        </SectionCard>

        <div className="space-y-6">
          <SectionCard kicker="Acciones rápidas" title="¿Qué quieres hacer ahora?">
            <ul className="grid gap-2">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <li key={action.href}>
                    <Link
                      href={action.href}
                      className="group flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 text-sm transition hover:-translate-y-0.5 hover:border-brand/50 hover:bg-cream/60"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-dark">
                        <Icon aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <p className="font-bold text-neutral-950">{action.label}</p>
                        <p className="text-xs text-neutral-500">{action.description}</p>
                      </span>
                      <FiArrowRight
                        aria-hidden
                        className="shrink-0 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-brand-dark"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </SectionCard>

          <SectionCard
            kicker="Auditoría"
            title="Eventos recientes"
            description="Cambios administrativos relevantes."
            action={
              <Link href="/admin/auditoria" className="text-xs font-bold text-brand-dark hover:underline">
                Ver todo
              </Link>
            }
          >
            {auditLogs.length === 0 ? (
              <EmptyState
                icon={<FiClipboard aria-hidden />}
                title="Sin eventos"
                description="Aún no hay actividad administrativa registrada."
              />
            ) : (
              <ul className="grid gap-2">
                {auditLogs.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-2xl border border-stone-200 bg-white p-3 text-sm"
                  >
                    <p className="font-bold text-neutral-950">
                      {humanizeAction(log.action)}
                    </p>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-neutral-500">
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-semibold text-neutral-600">
                        {log.entityType}
                      </span>
                      <span>·</span>
                      <span>{formatRelative(new Date(log.createdAt))}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>
    </>
  );
}

export default AdminDashboardClient;

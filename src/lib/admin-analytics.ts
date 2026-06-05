import {
  AppointmentPaymentMethod,
  AppointmentPaymentStatus,
  AppointmentStatus,
  CustomerPenaltyStatus,
  type Prisma,
} from "@prisma/client";
import {
  BarbershopError,
  dateStringToDbDate,
  dbDateToDateString,
  isValidDateString,
} from "@/lib/barbershop";
import { prisma } from "@/lib/prisma";
import { getTodayInputValue } from "@/lib/utils";

export type AnalyticsPreset = "today" | "week" | "month" | "last-month" | "custom";

export type AnalyticsFilters = {
  dateFrom?: string;
  dateTo?: string;
  barberId?: string;
  serviceId?: string;
  paymentMethod?: AppointmentPaymentMethod;
  status?: AppointmentStatus;
};

export type AnalyticsDateRange = {
  start: string;
  end: string;
};

const analyticsInclude = {
  customer: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      email: true,
      createdAt: true,
    },
  },
  barber: {
    select: {
      id: true,
      name: true,
    },
  },
  service: {
    select: {
      id: true,
      name: true,
      priceCents: true,
      durationMinutes: true,
    },
  },
  penalties: {
    select: {
      id: true,
      status: true,
      amountCents: true,
    },
  },
} satisfies Prisma.AppointmentInclude;

export type AnalyticsAppointment = Prisma.AppointmentGetPayload<{
  include: typeof analyticsInclude;
}>;

type RevenueAppointment = {
  status: AppointmentStatus;
  paymentMethod: AppointmentPaymentMethod;
  paymentStatus: AppointmentPaymentStatus;
  service: {
    priceCents: number;
  };
};

type CountableAppointment = RevenueAppointment & {
  serviceId: string;
  barberId: string;
  service: {
    id: string;
    name: string;
    priceCents: number;
  };
  barber: {
    id: string;
    name: string;
  };
};

const REVENUE_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.COMPLETED,
];

const ACTIVE_ANALYTICS_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.PENDING_PAYMENT,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.COMPLETED,
];

const COMPLETED_REVENUE_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.COMPLETED,
];

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function eachDate(start: string, end: string) {
  const dates: string[] = [];
  let cursor = dateStringToDbDate(start);
  const last = dateStringToDbDate(end);
  while (cursor <= last) {
    dates.push(dateKey(cursor));
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function ensureRange(filters: AnalyticsFilters) {
  const start = filters.dateFrom ?? getTodayInputValue();
  const end = filters.dateTo ?? start;
  if (!isValidDateString(start) || !isValidDateString(end)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_DATE");
  }
  if (dateStringToDbDate(start) > dateStringToDbDate(end)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_DATE_RANGE");
  }
  return { start, end };
}

export function getMonthRangeForDate(date: string) {
  if (!isValidDateString(date)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_DATE");
  }

  const base = dateStringToDbDate(date);
  const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1));
  const end = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0));

  return {
    start: dbDateToDateString(start),
    end: dbDateToDateString(end),
  };
}

export function getWeekRangeForDate(date: string) {
  if (!isValidDateString(date)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_DATE");
  }
  const base = dateStringToDbDate(date);
  const day = base.getUTCDay() || 7;
  const start = addDays(base, 1 - day);
  const end = addDays(start, 6);
  return {
    start: dbDateToDateString(start),
    end: dbDateToDateString(end),
  };
}

export function resolveAnalyticsDateRange(
  preset: AnalyticsPreset = "month",
  input: { dateFrom?: string | null; dateTo?: string | null; today?: Date } = {}
): AnalyticsDateRange {
  const today = input.today ? dateKey(input.today) : getTodayInputValue();
  if (preset === "today") return { start: today, end: today };
  if (preset === "week") return getWeekRangeForDate(today);
  if (preset === "month") return getMonthRangeForDate(today);
  if (preset === "last-month") {
    const base = dateStringToDbDate(today);
    const lastMonthDate = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - 1, 1));
    return getMonthRangeForDate(dateKey(lastMonthDate));
  }
  const start = input.dateFrom ?? today;
  const end = input.dateTo ?? start;
  return ensureRange({ dateFrom: start, dateTo: end });
}

export function shouldCountEstimatedRevenue(appointment: RevenueAppointment) {
  if (!REVENUE_STATUSES.includes(appointment.status)) return false;
  if (appointment.paymentMethod === AppointmentPaymentMethod.MERCADO_PAGO) {
    return appointment.paymentStatus === AppointmentPaymentStatus.PAID;
  }
  return true;
}

export function shouldCountCompletedRevenue(appointment: RevenueAppointment) {
  if (!COMPLETED_REVENUE_STATUSES.includes(appointment.status)) return false;
  if (appointment.paymentMethod === AppointmentPaymentMethod.MERCADO_PAGO) {
    return appointment.paymentStatus === AppointmentPaymentStatus.PAID;
  }
  return true;
}

export function shouldCountConfirmedPaidRevenue(appointment: RevenueAppointment) {
  if (appointment.paymentMethod === AppointmentPaymentMethod.MERCADO_PAGO) {
    return (
      REVENUE_STATUSES.includes(appointment.status) &&
      appointment.paymentStatus === AppointmentPaymentStatus.PAID
    );
  }
  return appointment.status === AppointmentStatus.COMPLETED;
}

export function sumEstimatedRevenueCents(appointments: RevenueAppointment[]) {
  return appointments.reduce((sum, appointment) => {
    if (!shouldCountEstimatedRevenue(appointment)) return sum;
    return sum + appointment.service.priceCents;
  }, 0);
}

export function sumCompletedRevenueCents(appointments: RevenueAppointment[]) {
  return appointments.reduce((sum, appointment) => {
    if (!shouldCountCompletedRevenue(appointment)) return sum;
    return sum + appointment.service.priceCents;
  }, 0);
}

export function sumConfirmedPaidRevenueCents(appointments: RevenueAppointment[]) {
  return appointments.reduce((sum, appointment) => {
    if (!shouldCountConfirmedPaidRevenue(appointment)) return sum;
    return sum + appointment.service.priceCents;
  }, 0);
}

export function topCounts<T extends { id: string; name: string }>(
  rows: T[],
  limit = 5
) {
  const counts = new Map<string, { id: string; name: string; count: number }>();
  rows.forEach((row) => {
    const current = counts.get(row.id);
    counts.set(row.id, {
      id: row.id,
      name: row.name,
      count: (current?.count ?? 0) + 1,
    });
  });

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function buildAnalyticsWhere(filters: AnalyticsFilters) {
  const range = ensureRange(filters);
  const where: Prisma.AppointmentWhereInput = {
    appointmentDate: {
      gte: dateStringToDbDate(range.start),
      lte: dateStringToDbDate(range.end),
    },
  };
  if (filters.barberId) where.barberId = filters.barberId;
  if (filters.serviceId) where.serviceId = filters.serviceId;
  if (filters.paymentMethod) where.paymentMethod = filters.paymentMethod;
  if (filters.status) where.status = filters.status;
  return where;
}

export async function getAnalyticsAppointments(filters: AnalyticsFilters) {
  return prisma.appointment.findMany({
    where: buildAnalyticsWhere(filters),
    include: analyticsInclude,
    orderBy: [{ appointmentDate: "asc" }, { startTime: "asc" }],
    take: 5000,
  });
}

export function getAnalyticsSummaryFromRows(
  appointments: AnalyticsAppointment[],
  customerTotalCounts = new Map<string, number>()
) {
  const total = appointments.length;
  const completed = appointments.filter((item) => item.status === AppointmentStatus.COMPLETED).length;
  const confirmed = appointments.filter((item) => item.status === AppointmentStatus.CONFIRMED).length;
  const pending = appointments.filter((item) => item.status === AppointmentStatus.PENDING).length;
  const pendingPayment = appointments.filter(
    (item) => item.status === AppointmentStatus.PENDING_PAYMENT
  ).length;
  const cancelled = appointments.filter((item) => item.status === AppointmentStatus.CANCELLED).length;
  const noShows = appointments.filter((item) => item.status === AppointmentStatus.NO_SHOW).length;
  const estimatedRevenueCents = sumEstimatedRevenueCents(appointments);
  const completedRevenueCents = sumCompletedRevenueCents(appointments);
  const confirmedPaidRevenueCents = sumConfirmedPaidRevenueCents(appointments);
  const revenueAppointments = appointments.filter(shouldCountEstimatedRevenue);
  const ticketAverageCents = revenueAppointments.length
    ? Math.round(estimatedRevenueCents / revenueAppointments.length)
    : 0;
  const customerIds = new Set(appointments.map((item) => item.customerId));
  const appointmentDays = appointments.map((item) => dateKey(item.appointmentDate)).sort();
  const firstDay = appointmentDays.length ? appointmentDays[0] : "";
  const lastDay = appointmentDays.length ? appointmentDays[appointmentDays.length - 1] : "";
  const newCustomers = new Set(
    appointments
      .filter((item) => {
        const created = dateKey(item.customer.createdAt);
        return Boolean(firstDay && lastDay && created >= firstDay && created <= lastDay);
      })
      .map((item) => item.customerId)
  );
  const recurrentCustomers = Array.from(customerIds).filter(
    (customerId) => (customerTotalCounts.get(customerId) ?? 0) > 1
  ).length;
  const pendingPenaltyIds = new Set(
    appointments.flatMap((item) =>
      item.penalties
        .filter((penalty) => penalty.status === CustomerPenaltyStatus.PENDING)
        .map((penalty) => penalty.id)
    )
  );

  return {
    total,
    completed,
    confirmed,
    pending,
    pendingPayment,
    cancelled,
    noShows,
    estimatedRevenueCents,
    projectedRevenueCents: estimatedRevenueCents - completedRevenueCents,
    completedRevenueCents,
    confirmedPaidRevenueCents,
    pendingPenalties: pendingPenaltyIds.size,
    newCustomers: newCustomers.size,
    recurrentCustomers,
    ticketAverageCents,
  };
}

export function getAppointmentsByDayFromRows(
  appointments: AnalyticsAppointment[],
  range: AnalyticsDateRange
) {
  const byDay = new Map(eachDate(range.start, range.end).map((day) => [day, 0]));
  appointments.forEach((item) => {
    const day = dateKey(item.appointmentDate);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  });
  return Array.from(byDay, ([date, count]) => ({ date, count }));
}

export function getRevenueByDayFromRows(
  appointments: AnalyticsAppointment[],
  range: AnalyticsDateRange
) {
  const byDay = new Map(eachDate(range.start, range.end).map((day) => [day, 0]));
  appointments.forEach((item) => {
    if (!shouldCountEstimatedRevenue(item)) return;
    const day = dateKey(item.appointmentDate);
    byDay.set(day, (byDay.get(day) ?? 0) + item.service.priceCents);
  });
  return Array.from(byDay, ([date, revenueCents]) => ({ date, revenueCents }));
}

export function getTopServicesFromRows(appointments: AnalyticsAppointment[], limit = 8) {
  const rows = new Map<
    string,
    { serviceId: string; name: string; appointmentCount: number; estimatedRevenueCents: number; totalPriceCents: number }
  >();

  appointments.forEach((item) => {
    const current = rows.get(item.serviceId) ?? {
      serviceId: item.serviceId,
      name: item.service.name,
      appointmentCount: 0,
      estimatedRevenueCents: 0,
      totalPriceCents: 0,
    };
    current.appointmentCount += 1;
    current.totalPriceCents += item.service.priceCents;
    if (shouldCountEstimatedRevenue(item)) {
      current.estimatedRevenueCents += item.service.priceCents;
    }
    rows.set(item.serviceId, current);
  });

  return Array.from(rows.values())
    .map((row) => ({
      ...row,
      averagePriceCents: row.appointmentCount
        ? Math.round(row.totalPriceCents / row.appointmentCount)
        : 0,
    }))
    .sort((a, b) => b.appointmentCount - a.appointmentCount || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function getBarberPerformanceFromRows(appointments: AnalyticsAppointment[]) {
  const rows = new Map<
    string,
    {
      barberId: string;
      name: string;
      appointmentCount: number;
      completed: number;
      cancelled: number;
      noShows: number;
      estimatedRevenueCents: number;
    }
  >();

  appointments.forEach((item) => {
    const current = rows.get(item.barberId) ?? {
      barberId: item.barberId,
      name: item.barber.name,
      appointmentCount: 0,
      completed: 0,
      cancelled: 0,
      noShows: 0,
      estimatedRevenueCents: 0,
    };
    current.appointmentCount += 1;
    if (item.status === AppointmentStatus.COMPLETED) current.completed += 1;
    if (item.status === AppointmentStatus.CANCELLED) current.cancelled += 1;
    if (item.status === AppointmentStatus.NO_SHOW) current.noShows += 1;
    if (shouldCountEstimatedRevenue(item)) {
      current.estimatedRevenueCents += item.service.priceCents;
    }
    rows.set(item.barberId, current);
  });

  return Array.from(rows.values()).sort(
    (a, b) => b.appointmentCount - a.appointmentCount || a.name.localeCompare(b.name)
  );
}

export function getPaymentBreakdownFromRows(appointments: AnalyticsAppointment[]) {
  const cash = appointments.filter(
    (item) => item.paymentMethod === AppointmentPaymentMethod.CASH
  ).length;
  const mercadoPago = appointments.filter(
    (item) => item.paymentMethod === AppointmentPaymentMethod.MERCADO_PAGO
  ).length;
  const paid = appointments.filter(
    (item) => item.paymentStatus === AppointmentPaymentStatus.PAID
  ).length;
  const pendingPayment = appointments.filter(
    (item) => item.paymentStatus === AppointmentPaymentStatus.PENDING
  ).length;

  return { cash, mercadoPago, paid, pendingPayment };
}

export function getNoShowPenaltyStatsFromRows(appointments: AnalyticsAppointment[]) {
  const penalties = new Map<string, { status: CustomerPenaltyStatus; amountCents: number }>();
  appointments.forEach((item) => {
    item.penalties.forEach((penalty) => {
      penalties.set(penalty.id, {
        status: penalty.status,
        amountCents: penalty.amountCents,
      });
    });
  });

  const values = Array.from(penalties.values());
  const pending = values.filter((item) => item.status === CustomerPenaltyStatus.PENDING);
  return {
    noShowCount: appointments.filter((item) => item.status === AppointmentStatus.NO_SHOW).length,
    pendingPenaltyCount: pending.length,
    paidPenaltyCount: values.filter((item) => item.status === CustomerPenaltyStatus.PAID).length,
    waivedPenaltyCount: values.filter((item) => item.status === CustomerPenaltyStatus.WAIVED).length,
    pendingAmountCents: pending.reduce((sum, item) => sum + item.amountCents, 0),
  };
}

export function getFrequentCustomersFromRows(appointments: AnalyticsAppointment[], limit = 10) {
  const rows = new Map<
    string,
    {
      customerId: string;
      name: string;
      phone: string;
      appointmentCount: number;
      lastAppointmentDate: string;
      noShowCount: number;
    }
  >();

  appointments.forEach((item) => {
    const date = dateKey(item.appointmentDate);
    const current = rows.get(item.customerId) ?? {
      customerId: item.customerId,
      name: item.customer.fullName,
      phone: item.customer.phone,
      appointmentCount: 0,
      lastAppointmentDate: date,
      noShowCount: 0,
    };
    current.appointmentCount += 1;
    if (date > current.lastAppointmentDate) current.lastAppointmentDate = date;
    if (item.status === AppointmentStatus.NO_SHOW) current.noShowCount += 1;
    rows.set(item.customerId, current);
  });

  return Array.from(rows.values())
    .sort(
      (a, b) =>
        b.appointmentCount - a.appointmentCount ||
        b.lastAppointmentDate.localeCompare(a.lastAppointmentDate) ||
        a.name.localeCompare(b.name)
    )
    .slice(0, limit);
}

async function getCustomerTotalCounts(customerIds: string[]) {
  if (customerIds.length === 0) return new Map<string, number>();
  const rows = await prisma.appointment.groupBy({
    by: ["customerId"],
    where: { customerId: { in: customerIds } },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.customerId, row._count._all]));
}

export async function getAnalyticsSummary(filters: AnalyticsFilters) {
  const rows = await getAnalyticsAppointments(filters);
  const counts = await getCustomerTotalCounts([...new Set(rows.map((row) => row.customerId))]);
  return getAnalyticsSummaryFromRows(rows, counts);
}

export async function getAppointmentsByDay(filters: AnalyticsFilters) {
  const range = ensureRange(filters);
  return getAppointmentsByDayFromRows(await getAnalyticsAppointments(filters), range);
}

export async function getRevenueByDay(filters: AnalyticsFilters) {
  const range = ensureRange(filters);
  return getRevenueByDayFromRows(await getAnalyticsAppointments(filters), range);
}

export async function getTopServices(filters: AnalyticsFilters) {
  return getTopServicesFromRows(await getAnalyticsAppointments(filters));
}

export async function getBarberPerformance(filters: AnalyticsFilters) {
  return getBarberPerformanceFromRows(await getAnalyticsAppointments(filters));
}

export async function getPaymentBreakdown(filters: AnalyticsFilters) {
  return getPaymentBreakdownFromRows(await getAnalyticsAppointments(filters));
}

export async function getNoShowPenaltyStats(filters: AnalyticsFilters) {
  return getNoShowPenaltyStatsFromRows(await getAnalyticsAppointments(filters));
}

export async function getFrequentCustomers(filters: AnalyticsFilters) {
  return getFrequentCustomersFromRows(await getAnalyticsAppointments(filters));
}

export async function getAnalyticsReport(filters: AnalyticsFilters) {
  const range = ensureRange(filters);
  const appointments = await getAnalyticsAppointments(filters);
  const customerCounts = await getCustomerTotalCounts([
    ...new Set(appointments.map((item) => item.customerId)),
  ]);

  return {
    range,
    filters,
    summary: getAnalyticsSummaryFromRows(appointments, customerCounts),
    appointmentsByDay: getAppointmentsByDayFromRows(appointments, range),
    revenueByDay: getRevenueByDayFromRows(appointments, range),
    topServices: getTopServicesFromRows(appointments),
    barberPerformance: getBarberPerformanceFromRows(appointments),
    paymentBreakdown: getPaymentBreakdownFromRows(appointments),
    noShowPenaltyStats: getNoShowPenaltyStatsFromRows(appointments),
    frequentCustomers: getFrequentCustomersFromRows(appointments),
  };
}

export function parseAnalyticsFilters(searchParams: URLSearchParams): AnalyticsFilters {
  const preset = (searchParams.get("preset") ?? "month") as AnalyticsPreset;
  const range = resolveAnalyticsDateRange(preset, {
    dateFrom: searchParams.get("dateFrom"),
    dateTo: searchParams.get("dateTo"),
  });
  const paymentMethodParam = searchParams.get("paymentMethod");
  const statusParam = searchParams.get("status");

  return {
    dateFrom: range.start,
    dateTo: range.end,
    barberId: searchParams.get("barberId") || undefined,
    serviceId: searchParams.get("serviceId") || undefined,
    paymentMethod:
      paymentMethodParam && paymentMethodParam in AppointmentPaymentMethod
        ? AppointmentPaymentMethod[
            paymentMethodParam as keyof typeof AppointmentPaymentMethod
          ]
        : undefined,
    status:
      statusParam && statusParam in AppointmentStatus
        ? AppointmentStatus[statusParam as keyof typeof AppointmentStatus]
        : undefined,
  };
}

export async function getOperationalDashboardStats(date = getTodayInputValue()) {
  if (!isValidDateString(date)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_DATE");
  }

  const dbDate = dateStringToDbDate(date);
  const monthRange = getMonthRangeForDate(date);
  const monthWhere = {
    appointmentDate: {
      gte: dateStringToDbDate(monthRange.start),
      lte: dateStringToDbDate(monthRange.end),
    },
  };

  const [
    todayAppointments,
    monthAppointments,
    pending,
    pendingPayment,
    noShowsThisMonth,
    pendingPenalties,
    blockedToday,
  ] = await Promise.all([
    prisma.appointment.findMany({
      where: { appointmentDate: dbDate },
      include: {
        service: { select: { id: true, name: true, priceCents: true } },
        barber: { select: { id: true, name: true } },
      },
    }),
    prisma.appointment.findMany({
      where: monthWhere,
      include: {
        service: { select: { id: true, name: true, priceCents: true } },
        barber: { select: { id: true, name: true } },
      },
    }),
    prisma.appointment.count({ where: { status: AppointmentStatus.PENDING } }),
    prisma.appointment.count({
      where: {
        OR: [
          { status: AppointmentStatus.PENDING_PAYMENT },
          { paymentStatus: AppointmentPaymentStatus.PENDING },
        ],
      },
    }),
    prisma.appointment.count({
      where: {
        ...monthWhere,
        status: AppointmentStatus.NO_SHOW,
      },
    }),
    prisma.customerPenalty.count({ where: { status: CustomerPenaltyStatus.PENDING } }),
    prisma.blockedSlot.count({ where: { blockDate: dbDate } }),
  ]);

  const activeMonthAppointments = (monthAppointments as CountableAppointment[]).filter(
    (appointment) => ACTIVE_ANALYTICS_STATUSES.includes(appointment.status)
  );
  const paymentMethodSplit = [
    {
      method: AppointmentPaymentMethod.CASH,
      label: "Efectivo",
      count: activeMonthAppointments.filter(
        (appointment) => appointment.paymentMethod === AppointmentPaymentMethod.CASH
      ).length,
    },
    {
      method: AppointmentPaymentMethod.MERCADO_PAGO,
      label: "Mercado Pago",
      count: activeMonthAppointments.filter(
        (appointment) => appointment.paymentMethod === AppointmentPaymentMethod.MERCADO_PAGO
      ).length,
    },
  ];

  const confirmedToday = todayAppointments.filter(
    (appointment) => appointment.status === AppointmentStatus.CONFIRMED
  ).length;

  const completedThisMonth = monthAppointments.filter(
    (appointment) => appointment.status === AppointmentStatus.COMPLETED
  ).length;

  const confirmed = await prisma.appointment.count({
    where: { status: AppointmentStatus.CONFIRMED },
  });

  const servicesMostBookedThisMonth = topCounts(
    activeMonthAppointments.map((appointment) => ({
      id: appointment.service.id,
      name: appointment.service.name,
    }))
  );
  const barberAppointmentCountThisMonth = topCounts(
    activeMonthAppointments.map((appointment) => ({
      id: appointment.barber.id,
      name: appointment.barber.name,
    }))
  );

  const estimatedRevenueTodayCents = sumEstimatedRevenueCents(todayAppointments);
  const estimatedRevenueMonthCents = sumEstimatedRevenueCents(monthAppointments);

  return {
    today: todayAppointments.length,
    confirmedToday,
    pending,
    pendingPayment,
    confirmed,
    completedThisMonth,
    blockedToday,
    noShowsThisMonth,
    pendingPenalties,
    estimatedRevenueCents: estimatedRevenueMonthCents,
    estimatedRevenueTodayCents,
    estimatedRevenueMonthCents,
    servicesMostBookedThisMonth,
    barberAppointmentCountThisMonth,
    paymentMethodSplit,
    monthRange,
  };
}

function csvEscape(value: unknown) {
  const text = String(value ?? "").replace(/\r?\n/g, " ");
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function analyticsAppointmentsToCsv(appointments: AnalyticsAppointment[]) {
  const headers = [
    "date",
    "customer",
    "phone",
    "barber",
    "service",
    "appointment_status",
    "payment_method",
    "payment_status",
    "price_mxn",
    "no_show_penalty_status",
  ];

  const rows = appointments.map((appointment) => [
    dateKey(appointment.appointmentDate),
    appointment.customer.fullName,
    appointment.customer.phone,
    appointment.barber.name,
    appointment.service.name,
    appointment.status,
    appointment.paymentMethod,
    appointment.paymentStatus,
    (appointment.service.priceCents / 100).toFixed(2),
    appointment.penalties.map((penalty) => penalty.status).join("|"),
  ]);

  return [headers, ...rows]
    .map((row) => row.map(csvEscape).join(","))
    .join("\n");
}

import { AppointmentStatus, Prisma } from "@prisma/client";
import {
  BarbershopError,
  dateStringToDbDate,
  dbDateToDateString,
  expireOldPendingPaymentAppointments,
  getAppointments,
  getBlockedSlots,
  isValidDateString,
} from "@/lib/barbershop";
import { prisma } from "@/lib/prisma";

export type AgendaFilters = {
  date: string;
  barberId?: string;
  status?: AppointmentStatus;
};

export type WeeklyCalendarFilters = {
  weekStart: string;
  barberId?: string;
};

export function addDaysToDateString(date: string, days: number) {
  const value = dateStringToDbDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return dbDateToDateString(value);
}

export function getWeekRange(weekStart: string) {
  if (!isValidDateString(weekStart)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_WEEK_START");
  }

  return {
    weekStart,
    weekEnd: addDaysToDateString(weekStart, 6),
    days: Array.from({ length: 7 }, (_, index) => addDaysToDateString(weekStart, index)),
  };
}

export async function getAgendaData(filters: AgendaFilters) {
  if (!isValidDateString(filters.date)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_DATE");
  }

  await expireOldPendingPaymentAppointments();

  const [appointments, blockedSlots] = await Promise.all([
    getAppointments({
      date: filters.date,
      barberId: filters.barberId,
      status: filters.status,
    }),
    getBlockedSlots({
      date: filters.date,
      barberId: filters.barberId,
    }),
  ]);

  return {
    date: filters.date,
    appointments: appointments.sort((a, b) => a.startTime.localeCompare(b.startTime)),
    blockedSlots: blockedSlots.sort((a, b) => a.startTime.localeCompare(b.startTime)),
  };
}

export async function getWeeklyCalendarData(filters: WeeklyCalendarFilters) {
  const range = getWeekRange(filters.weekStart);
  await expireOldPendingPaymentAppointments();

  const blockedWhere: Prisma.BlockedSlotWhereInput = {
    blockDate: {
      gte: dateStringToDbDate(range.weekStart),
      lte: dateStringToDbDate(range.weekEnd),
    },
  };
  if (filters.barberId) blockedWhere.barberId = filters.barberId;

  const [appointments, blockedSlots] = await Promise.all([
    getAppointments({
      dateFrom: range.weekStart,
      dateTo: range.weekEnd,
      barberId: filters.barberId,
    }),
    prisma.blockedSlot.findMany({
      where: blockedWhere,
      include: { barber: true },
      orderBy: [{ blockDate: "asc" }, { startTime: "asc" }],
      take: 500,
    }),
  ]);

  return {
    ...range,
    appointments: appointments.sort((a, b) => {
      const dateOrder = dbDateToDateString(a.appointmentDate).localeCompare(
        dbDateToDateString(b.appointmentDate)
      );
      return dateOrder || a.startTime.localeCompare(b.startTime);
    }),
    blockedSlots,
  };
}

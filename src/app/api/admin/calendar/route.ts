import { z } from "zod";
import { admin } from "@/app/api/admin/_utils";
import { adminAppointment, appointmentFilters, appointmentInclude, getSettings, loadAvailability } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";
import { addDays, ALL_HOURS, dateKey, dateSchema, dbDate, idSchema, overlaps, storedRange } from "@/lib/scheduling";
import { getTodayInputValue } from "@/lib/utils";

const filters = z.object({ date: dateSchema, view: z.enum(["day", "week"]), barberId: idSchema.optional(), status: appointmentFilters.shape.status });

export const GET = admin(async (req) => {
  const { date, view, barberId, status } = filters.parse(Object.fromEntries(req.nextUrl.searchParams));
  const first = view === "day" ? date : addDays(date, -((dbDate(date).getUTCDay() + 6) % 7));
  const dates = Array.from({ length: view === "day" ? 1 : 7 }, (_, i) => addDays(first, i));
  const last = dates[dates.length - 1];
  const [settings, barbers, rows] = await Promise.all([
    getSettings(),
    prisma.barber.findMany({ select: { id: true, name: true, weeklyHours: true, isActive: true }, orderBy: { name: "asc" } }),
    prisma.appointment.findMany({
      where: { barberId, status, appointmentDate: { gte: dbDate(first), lte: dbDate(last) } },
      include: appointmentInclude, orderBy: [{ startTime: "asc" }, { id: "asc" }],
    }),
  ]);
  const visible = barbers.filter((barber) => barberId ? barber.id === barberId :
    barber.isActive || rows.some((row) => row.barberId === barber.id));
  const { state: available } = await loadAvailability(prisma, visible, first, last, settings);
  const byDate = new Map<string, typeof rows>();
  for (const row of rows) {
    const index = row.barberId + "/" + dateKey(row.appointmentDate);
    const events = byDate.get(index) ?? [];
    events.push(row);
    byDate.set(index, events);
  }

  const columns = dates.flatMap((date) => visible.map((barber) => {
    const events = byDate.get(barber.id + "/" + date) ?? [];
    return {
      date, barberId: barber.id, name: barber.name,
      hours: ALL_HOURS.map((range) => ({
        ...range, state: available(barber, date, range),
        items: events.filter((row) => row.startTime >= range.start && row.startTime < range.end ||
          (!ALL_HOURS.some((hour) => row.startTime >= hour.start && row.startTime < hour.end) && overlaps(range, storedRange(row)) && range.start === "00:00"))
          .map(adminAppointment),
      })),
    };
  }));
  return json({ dates, columns, barbers: barbers.map(({ id, name }) => ({ id, name })), today: getTodayInputValue() });
});

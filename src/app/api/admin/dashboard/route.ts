import { admin } from "@/app/api/admin/_utils";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";
import { BUSINESS_TIME_ZONE } from "@/lib/constants";
import { addDays, dbDate, instant } from "@/lib/scheduling";
import { getTodayInputValue } from "@/lib/utils";

export const GET = admin(async () => {
  const today = getTodayInputValue();
  const start = instant(today, "00:00");
  const end = instant(addDays(today, 1), "00:00");
  const appointmentDate = dbDate(today);
  const now = new Date();
  const localClock = new Intl.DateTimeFormat("en-GB", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", minute: "2-digit" }).format(now);
  const [todayCount, upcoming, completed, cancelled, received, due, activeBarbers, activeServices] = await Promise.all([
    prisma.appointment.count({ where: { appointmentDate } }),
    prisma.appointment.count({ where: { status: "CONFIRMED", OR: [
      { appointmentDate: { gt: appointmentDate } }, { appointmentDate, startTime: { gt: localClock } },
    ] } }),
    prisma.appointment.count({ where: { status: "COMPLETED" } }),
    prisma.appointment.count({ where: { status: "CANCELLED" } }),
    prisma.appointment.aggregate({ where: { paymentMethod: "CASH", paymentStatus: "PAID", paidAt: { gte: start, lt: end } },
      _sum: { priceCents: true } }),
    prisma.appointment.aggregate({ where: { appointmentDate, paymentMethod: "CASH", paymentStatus: "UNPAID",
      status: { in: ["CONFIRMED", "COMPLETED"] } }, _sum: { priceCents: true } }),
    prisma.barber.count({ where: { isActive: true } }),
    prisma.service.count({ where: { isActive: true } }),
  ]);
  return json({ todayCount, upcoming, completed, cancelled, received: received._sum.priceCents ?? 0, due: due._sum.priceCents ?? 0, activeBarbers, activeServices });
});

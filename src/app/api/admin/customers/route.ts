import { z } from "zod";
import { admin } from "@/app/api/admin/_utils";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";
import { dateKey } from "@/lib/scheduling";

const query = z.object({ search: z.string().trim().max(100).default(""), page: z.coerce.number().int().min(1).max(10000).default(1) });
export const GET = admin(async (req) => {
  const { search, page } = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const digits = search.replace(/\D/g, "");
  const where = search ? { OR: [
    { fullName: { contains: search, mode: "insensitive" as const } },
    ...(digits.length >= 3 ? [{ phone: { contains: digits } }, { normalizedPhone: { contains: digits } }] : []),
  ] } : {};
  const [rows, total] = await Promise.all([
    prisma.customer.findMany({
      where, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (page - 1) * 30, take: 30,
      select: { id: true, fullName: true, phone: true, _count: { select: { appointments: true } },
        appointments: { orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }], take: 1,
          select: { id: true, appointmentDate: true } } },
    }),
    prisma.customer.count({ where }),
  ]);
  return json({ total, items: rows.map(({ id, fullName, phone, _count, appointments: [latest] }) => ({
    id, fullName, phone, total: _count.appointments, latest: latest && { id: latest.id, date: dateKey(latest.appointmentDate) },
  })) });
});

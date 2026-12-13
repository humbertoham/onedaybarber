import { z } from "zod";
import { admin } from "@/app/api/admin/_utils";
import { changeBusinessClosure } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";
import { dateKey, dateSchema, dbDate } from "@/lib/scheduling";
import { getTodayInputValue } from "@/lib/utils";
import { prisma } from "@/lib/prisma";

export const GET = admin(async () => {
  const items = await prisma.businessClosure.findMany({
    where: { date: { gte: dbDate(getTodayInputValue()) } }, orderBy: { date: "asc" },
  });
  return json({ items: items.map((item) => ({ ...item, date: dateKey(item.date) })) });
});

export const POST = admin(async (req) => {
  const { date, reason } = z.object({ date: dateSchema, reason: z.string().trim().max(200).optional() }).parse(await req.json());
  await changeBusinessClosure(date, { reason });
  return json({ ok: true });
});

export const DELETE = admin(async (req) => {
  const date = dateSchema.parse(req.nextUrl.searchParams.get("date"));
  await changeBusinessClosure(date);
  return json({ ok: true });
});

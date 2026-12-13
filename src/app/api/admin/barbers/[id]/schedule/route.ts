import { admin } from "@/app/api/admin/_utils";
import { changeSchedule, getSettings, scheduleSchema } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";
import { dateKey, dbDate, idSchema } from "@/lib/scheduling";
import { getTodayInputValue } from "@/lib/utils";

type Context = { params: Promise<{ id: string }> };

export const GET = admin(async (_req, _actor, { params }: Context) => {
  const id = idSchema.parse((await params).id);
  const today = dbDate(getTodayInputValue());
  const [settings, item] = await Promise.all([
    getSettings(),
    prisma.barber.findUniqueOrThrow({
      where: { id }, select: {
        weeklyHours: true,
        exceptions: { where: { date: { gte: today } }, orderBy: { date: "asc" } },
        blockedSlots: { where: { blockDate: { gte: today } }, orderBy: [{ blockDate: "asc" }, { startTime: "asc" }] },
      },
    }),
  ]);
  return json({
    weeklyHours: item.weeklyHours, businessHours: settings.weeklyHours,
    exceptions: item.exceptions.map(({ date, ...entry }) => ({ ...entry, date: dateKey(date) })),
    blockedSlots: item.blockedSlots.map(({ blockDate, ...entry }) => ({ ...entry, date: dateKey(blockDate) })),
  });
});

export const PATCH = admin(async (req, _actor, { params }: Context) => {
  await changeSchedule(idSchema.parse((await params).id), scheduleSchema.parse(await req.json()));
  return json({ ok: true });
});

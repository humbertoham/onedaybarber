import { admin } from "@/app/api/admin/_utils";
import { adminAppointment, appointmentInclude, appointmentUpdateSchema, updateAppointment } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";
import { idSchema } from "@/lib/scheduling";

type Context = { params: Promise<{ id: string }> };

export const GET = admin(async (_req, _actor, { params }: Context) => {
  const id = idSchema.parse((await params).id);
  return json({ item: adminAppointment(await prisma.appointment.findUniqueOrThrow({ where: { id }, include: appointmentInclude })) });
});

export const PATCH = admin(async (req, actor, { params }: Context) => {
  const id = idSchema.parse((await params).id);
  return json({ item: adminAppointment(await updateAppointment(id, appointmentUpdateSchema.parse(await req.json()), actor)) });
});

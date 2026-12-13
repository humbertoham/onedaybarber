import { serviceProfile } from "@/lib/catalog";
import { admin } from "@/app/api/admin/_utils";
import { BarbershopError, serviceMutationSchema } from "@/lib/barbershop";
import { removePhotoObject } from "@/lib/barber-photo";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";
import { HOUR, idSchema } from "@/lib/scheduling";

export const PATCH = admin(async (req, _actor, { params }: { params: Promise<{ id: string }> }) => {
  const id = idSchema.parse((await params).id);
  const { approveDemo, ...data } = serviceMutationSchema.parse(await req.json());
  return json({ item: serviceProfile(await prisma.service.update({ where: { id },
    data: { ...data, durationMinutes: HOUR, isDemo: approveDemo ? false : undefined } })) });
});

export const DELETE = admin(async (_req, _actor, { params }: { params: Promise<{ id: string }> }) => {
  const id = idSchema.parse((await params).id);
  const row = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Service" WHERE id = ${id} FOR UPDATE`;
    if (await tx.appointment.count({ where: { serviceId: id } })) {
      throw new BarbershopError("CATALOG_IN_USE", "Este servicio tiene citas registradas. Desactívalo para conservar su historial.");
    }
    return tx.service.delete({ where: { id }, select: { photoKey: true } });
  });
  return json({ cleanupPending: await removePhotoObject(id, "services", row.photoKey) });
});

import { admin } from "@/app/api/admin/_utils";
import { BarbershopError, barberMutationSchema, updateBarber } from "@/lib/barbershop";
import { removePhotoObject } from "@/lib/barber-photo";
import { barberProfile } from "@/lib/catalog";
import { json } from "@/lib/barbershop-api";
import { idSchema } from "@/lib/scheduling";
import { prisma } from "@/lib/prisma";

export const PATCH = admin(async (req, _actor, { params }: { params: Promise<{ id: string }> }) => {
  const id = idSchema.parse((await params).id);
  return json({ item: barberProfile(await updateBarber(id, barberMutationSchema.parse(await req.json()))) });
});

export const DELETE = admin(async (_req, _actor, { params }: { params: Promise<{ id: string }> }) => {
  const id = idSchema.parse((await params).id);
  const row = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Barber" WHERE id = ${id} FOR UPDATE`;
    if (await tx.appointment.count({ where: { barberId: id } })) {
      throw new BarbershopError("CATALOG_IN_USE", "Este perfil tiene citas registradas. Desactívalo para conservar su historial.");
    }
    return tx.barber.delete({ where: { id }, select: { photoKey: true } });
  });
  return json({ cleanupPending: await removePhotoObject(id, "barbers", row.photoKey) });
});

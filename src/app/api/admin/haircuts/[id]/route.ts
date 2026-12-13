import { admin } from "@/app/api/admin/_utils";
import { removePhotoObject } from "@/lib/barber-photo";
import { json } from "@/lib/barbershop-api";
import { haircutInclude, haircutProfile } from "@/lib/catalog";
import { haircutInput } from "@/lib/haircut-input";
import { prisma } from "@/lib/prisma";
import { idSchema } from "@/lib/scheduling";

type Context = { params: Promise<{ id: string }> };

export const PATCH = admin(async (req, _actor, { params }: Context) => {
  const id = idSchema.parse((await params).id);
  const { approveDemo, serviceId, ...data } = haircutInput.parse(await req.json());
  const item = await prisma.haircutStyle.update({ where: { id }, include: haircutInclude,
    data: { ...data, isDemo: approveDemo ? false : undefined, service: serviceId ? { connect: { id: serviceId } } : { disconnect: true } },
  });
  return json({ item: haircutProfile(item) });
});

export const DELETE = admin(async (_req, _actor, { params }: Context) => {
  const id = idSchema.parse((await params).id);
  const row = await prisma.haircutStyle.delete({ where: { id }, select: { photoKey: true } });
  return json({ cleanupPending: await removePhotoObject(id, "haircuts", row.photoKey) });
});

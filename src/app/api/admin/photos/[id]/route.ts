import { z } from "zod";
import { admin } from "@/app/api/admin/_utils";
import { editorialSlots } from "@/data/editorialPhotos";
import { PHOTO_LIMIT, savePhoto } from "@/lib/barber-photo";
import { BarbershopError } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";
import { sitePhotoId } from "@/lib/site-photos";

type Context = { params: Promise<{ id: string }> };
const altText = z.string().trim().min(5).max(180);
const metadata = z.object({ alt: altText.nullable(), isVisible: z.boolean(), displayOrder: z.int().min(0).max(100) });

export const POST = admin(async (req, _actor, { params }: Context) => {
  const id = sitePhotoId.parse((await params).id);
  if (Number(req.headers.get("content-length")) > PHOTO_LIMIT + 64 * 1024) {
    throw new BarbershopError("IMAGE_TOO_LARGE", "La foto debe pesar hasta 3 MB.", 413);
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File)) throw new BarbershopError("INVALID_IMAGE", "Selecciona una foto.", 400);
  const alt = altText.parse(form?.get("alt"));
  await prisma.sitePhoto.upsert({ where: { id }, create: { id, displayOrder: editorialSlots.indexOf(id) }, update: {} });
  return json(await savePhoto(id, file, "site", alt));
});

export const PATCH = admin(async (req, _actor, { params }: Context) => {
  const id = sitePhotoId.parse((await params).id);
  const data = metadata.parse(await req.json());
  const item = await prisma.sitePhoto.upsert({ where: { id }, create: { id, ...data }, update: data });
  return json({ id: item.id, isVisible: item.isVisible, displayOrder: item.displayOrder });
});

export const DELETE = admin(async (_req, _actor, { params }: Context) => {
  const id = sitePhotoId.parse((await params).id);
  return json(await savePhoto(id, undefined, "site"));
});

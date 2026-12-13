import { admin } from "@/app/api/admin/_utils";
import { Prisma } from "@prisma/client";
import { editorialSlots } from "@/data/editorialPhotos";
import { photoUrl } from "@/lib/barber-photo";
import { json } from "@/lib/barbershop-api";
import { prisma } from "@/lib/prisma";

export const GET = admin(async () => {
  const rows = await prisma.sitePhoto.findMany().catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") return null;
    throw error;
  });
  if (!rows) return json({ message: "El panel de fotografías requiere aplicar la migración del sitio." }, 503);
  return json({ items: editorialSlots.map((id, index) => {
    const row = rows.find((entry) => entry.id === id);
    return { id, alt: row?.alt ?? null, imageUrl: photoUrl(row?.photoKey ?? null), isVisible: row?.isVisible ?? true, displayOrder: row?.displayOrder ?? index };
  }) });
});

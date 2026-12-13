import { cache } from "react";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { photoUrl } from "@/lib/barber-photo";
import { editorialSlots, type SitePhotos } from "@/data/editorialPhotos";

export const sitePhotoId = z.enum(editorialSlots);

export const getSitePhotos = cache(async (): Promise<SitePhotos> => {
  try {
    const entries = await prisma.sitePhoto.findMany();
    return Object.fromEntries(entries.map(({ id, alt, isVisible, displayOrder, photoKey }) => [
      id, { id, alt, isVisible, displayOrder, imageUrl: photoUrl(photoKey) },
    ]));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") return {};
    throw error;
  }
});

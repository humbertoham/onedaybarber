import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { photoUrl, referencePhotoUrl } from "@/lib/barber-photo";
import { HOUR } from "@/lib/scheduling";
import { acceptsService, isDemoEnvironment } from "@/lib/booking-publication";

export const barberSelect = {
  id: true, name: true, bio: true, specialties: true, isActive: true, photoKey: true,
  isBookable: true, isDemo: true, displayOrder: true, restrictServices: true,
  services: { select: { id: true } },
} satisfies Prisma.BarberSelect;

export function barberProfile({ photoKey, services, restrictServices, ...row }: Prisma.BarberGetPayload<{ select: typeof barberSelect }>) {
  return { ...row, serviceIds: restrictServices ? services.map(({ id }) => id) : null, imageUrl: photoUrl(photoKey) };
}

export async function getBarbers(active = false) {
  const rows = await prisma.barber.findMany({
    select: barberSelect, where: active ? { isActive: true, isDemo: isDemoEnvironment() ? undefined : false } : undefined,
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }, { id: "asc" }],
  });
  return rows.map(barberProfile);
}

export function serviceProfile(row: Prisma.ServiceGetPayload<object>) {
  return {
    id: row.id, name: row.name, description: row.description, details: row.details, category: row.category, priceCents: row.priceCents,
    durationMinutes: HOUR, displayOrder: row.displayOrder, isActive: row.isActive, isBookable: row.isBookable, isDemo: row.isDemo,
    imageUrl: photoUrl(row.photoKey) ?? referencePhotoUrl(row.referencePhoto), photoAlt: row.photoAlt, illustrative: !row.photoKey && !!row.referencePhoto,
  };
}

export async function getServices(active = false) {
  const rows = await prisma.service.findMany({
    where: active ? { isActive: true, isDemo: isDemoEnvironment() ? undefined : false } : undefined,
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }, { id: "asc" }],
  });
  return rows.map(serviceProfile);
}

export function bookingCatalog<S extends { id: string; isBookable: boolean }, B extends { isBookable: boolean; serviceIds: string[] | null }>(
  services: S[], barbers: B[], open: boolean,
) {
  const eligible = barbers.filter(({ isBookable }) => isBookable);
  const bookable = open ? services.filter((service) => service.isBookable && eligible.some((barber) => acceptsService(barber, service.id))) : [];
  return { services: bookable, barbers: eligible.filter((barber) => bookable.some((service) => acceptsService(barber, service.id))) };
}

const haircutService = { select: { id: true, name: true, isActive: true, isBookable: true, isDemo: true } } as const;
const haircutInclude = { service: haircutService } satisfies Prisma.HaircutStyleInclude;
const imageCredits: Record<string, { name: string; source: string; license: string; label: string; synthetic?: boolean }> = {
  "model-mullet.webp": { name: "Wordzandguitar", source: "https://commons.wikimedia.org/wiki/File:Modern_Mullet.jpg", license: "https://creativecommons.org/licenses/by-sa/4.0/", label: "CC BY-SA 4.0" },
  "model-pompadour.webp": { name: "Jon Fletcher (Kimchifan)", source: "https://commons.wikimedia.org/wiki/File:Pompadour_hairstyle.jpg", license: "https://creativecommons.org/licenses/by-sa/3.0/", label: "CC BY-SA 3.0" },
  "model-low.webp": budgetPixel("man-with-low-fade-haircut-0d336bd4"),
  "model-taper.webp": budgetPixel("side-profile-man-with-taper-fade-63a13452"),
  "model-crop.webp": budgetPixel("portrait-of-southeast-asian-man-c757967f"),
};

function budgetPixel(slug: string) {
  return { name: "BudgetPixel AI", source: "https://budgetpixel.com/images/" + slug,
    license: "https://creativecommons.org/licenses/by/4.0/", label: "CC BY 4.0", synthetic: true };
}
export function haircutProfile(row: Prisma.HaircutStyleGetPayload<{ include: typeof haircutInclude }>) {
  const { id, name, description, characteristics, displayOrder, isDemo, isVisible, serviceId, service, photoAlt, photoKey, referencePhoto } = row;
  return {
    id, name, description, characteristics, displayOrder, isDemo, isVisible, serviceId, service, photoAlt,
    imageUrl: photoUrl(photoKey) ?? referencePhotoUrl(referencePhoto), illustrative: !photoKey && !!referencePhoto,
    imageCredit: !photoKey && referencePhoto ? imageCredits[referencePhoto] ?? null : null,
  };
}

export async function getHaircuts(visible = false) {
  const demo = isDemoEnvironment();
  const rows = await prisma.haircutStyle.findMany({
    where: visible ? { isVisible: true, isDemo: demo ? undefined : false } : undefined,
    include: haircutInclude, orderBy: [{ displayOrder: "asc" }, { name: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => haircutProfile(visible && (!row.service?.isActive || (row.service.isDemo && !demo)) ? { ...row, service: null } : row));
}

export { haircutInclude };

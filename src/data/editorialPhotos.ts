export const editorialPhotos = {
  hero: { label: "Portada", alt: "Barbero trabajando con máquina junto al sillón" },
  services: { label: "Servicios", alt: "Manos de un barbero trabajando con peine y tijeras" },
  story: { label: "Nuestra historia", alt: "Barbero junto a un cliente sentado frente al espejo" },
  calendar: { label: "Calendario", alt: "Máquinas, cepillos y tijeras sobre una superficie de madera" },
  "style-fade": { label: "Cortes · Degradado", alt: "Detalle de un degradado en los laterales trabajado con máquina" },
  "style-texture": { label: "Cortes · Textura", alt: "Perfil de un corte con rizos cortos y laterales rebajados" },
  "style-classic": { label: "Cortes · Clásico", alt: "Perfil de un corte clásico peinado hacia atrás" },
  experience: { label: "Tu visita", alt: "Detalle de un perfilado de barba en el sillón" },
  "gallery-chair": { label: "Galería · El sillón", alt: "Vista de un sillón y espejos en un taller de barbería" },
  "gallery-tools": { label: "Galería · Herramientas", alt: "Herramientas de barbería ordenadas en una estación de trabajo" },
  "gallery-shave": { label: "Galería · El detalle", alt: "Primer plano de un perfilado con navaja" },
  "book-visit": { label: "Reservación", alt: "Cliente de perfil durante su corte en el sillón" },
  "booking-cta": { label: "Invitación a reservar", alt: "Máquina de corte en uso junto al sillón" },
} as const;

export type EditorialSlot = keyof typeof editorialPhotos;
export const editorialSlots = Object.keys(editorialPhotos) as EditorialSlot[];
export const gallerySlots = ["gallery-chair", "gallery-tools", "gallery-shave"] as const satisfies readonly EditorialSlot[];

export type EditorialPhoto = { src: string; alt: string; illustrative: boolean };
export type SitePhotoEntry = { id: EditorialSlot; alt: string | null; imageUrl: string | null; isVisible: boolean; displayOrder: number };
export type SitePhotos = Partial<Record<EditorialSlot, SitePhotoEntry>>;

export function resolveEditorialPhoto(slot: EditorialSlot, photos: SitePhotos): EditorialPhoto {
  const uploaded = photos[slot];
  return uploaded?.isVisible && uploaded.imageUrl
    ? { src: uploaded.imageUrl, alt: uploaded.alt || editorialPhotos[slot].alt, illustrative: false }
    : { src: "/images/editorial/" + slot + ".webp", alt: editorialPhotos[slot].alt, illustrative: true };
}

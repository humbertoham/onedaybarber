import type { Service } from "@/lib/types";

export const services: Service[] = [
  {
    id: "svc-classic-cut",
    slug: "corte-clasico",
    name: "Corte clásico",
    description:
      "Corte limpio, detallado y adaptable a tu estilo diario. Ideal para mantener una imagen fresca.",
    durationMinutes: 35,
    priceCents: 18000,
    icon: "scissors",
    isActive: true,
  },
  {
    id: "svc-fade",
    slug: "fade-degradado",
    name: "Fade / Degradado",
    description:
      "Degradado pulido con técnica y paciencia, trabajado para que el perfil quede firme.",
    durationMinutes: 45,
    priceCents: 22000,
    icon: "fade",
    isActive: true,
    featured: true,
  },
  {
    id: "svc-cut-beard",
    slug: "corte-barba",
    name: "Corte + barba",
    description:
      "Servicio completo para cabello y barba con perfilado, navaja y acabado premium.",
    durationMinutes: 60,
    priceCents: 32000,
    icon: "crown",
    isActive: true,
    featured: true,
  },
  {
    id: "svc-beard",
    slug: "barba",
    name: "Barba",
    description:
      "Perfilado, rebaje y acabado con atención al detalle para una barba limpia y definida.",
    durationMinutes: 30,
    priceCents: 15000,
    icon: "beard",
    isActive: true,
  },
  {
    id: "svc-design",
    slug: "diseno-detallado",
    name: "Diseño / Detallado",
    description:
      "Líneas, cejas o detalles especiales para quienes quieren un toque más personal.",
    durationMinutes: 25,
    priceCents: 12000,
    icon: "razor",
    isActive: true,
  },
  {
    id: "svc-premium",
    slug: "servicio-premium",
    name: "Servicio premium",
    description:
      "Experiencia completa con corte, barba, lavado, styling y tiempo extra para cuidar cada detalle.",
    durationMinutes: 75,
    priceCents: 42000,
    icon: "spark",
    isActive: true,
  },
];

export const activeServices = services.filter((service) => service.isActive);

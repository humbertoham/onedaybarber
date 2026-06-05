import type { Barber } from "@/lib/types";

export const barbers: Barber[] = [
  {
    id: "barber-founder",
    slug: "barbero-one-day",
    name: "Barbero ONE DAY",
    role: "Fundador / Barbería",
    bio: "Disciplina, oficio y trato cercano. Perfil preparado para conectar disponibilidad real en Phase 2.",
    specialties: ["Fade", "Corte clásico", "Barba"],
    isActive: true,
    acceptsBookings: true,
  },
  {
    id: "barber-guest",
    slug: "barbero-invitado",
    name: "Barbero invitado",
    role: "Barbero",
    bio: "Espacio reservado para sumar equipo, agenda y especialidades cuando el negocio crezca.",
    specialties: ["Corte urbano", "Diseño", "Perfilado"],
    isActive: true,
    acceptsBookings: false,
  },
  {
    id: "barber-next",
    slug: "nuevo-talento",
    name: "Nuevo talento",
    role: "Próximamente",
    bio: "Placeholder para futuras contrataciones y gestión de horarios por barbero.",
    specialties: ["Aprendizaje", "Detalle", "Servicio"],
    isActive: false,
    acceptsBookings: false,
  },
];

export const activeBarbers = barbers.filter((barber) => barber.isActive);

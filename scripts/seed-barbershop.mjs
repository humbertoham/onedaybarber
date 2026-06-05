import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const services = [
  {
    name: "Corte clásico",
    description:
      "Corte limpio, detallado y adaptable a tu estilo diario. Ideal para mantener una imagen fresca.",
    durationMinutes: 35,
    priceCents: 18000,
  },
  {
    name: "Fade / Degradado",
    description:
      "Degradado pulido con técnica y paciencia, trabajado para que el perfil quede firme.",
    durationMinutes: 45,
    priceCents: 22000,
  },
  {
    name: "Corte + barba",
    description:
      "Servicio completo para cabello y barba con perfilado, navaja y acabado premium.",
    durationMinutes: 60,
    priceCents: 32000,
  },
  {
    name: "Barba",
    description:
      "Perfilado, rebaje y acabado con atención al detalle para una barba limpia y definida.",
    durationMinutes: 30,
    priceCents: 15000,
  },
  {
    name: "Diseño / Detallado",
    description:
      "Líneas, cejas o detalles especiales para quienes quieren un toque más personal.",
    durationMinutes: 25,
    priceCents: 12000,
  },
  {
    name: "Servicio premium",
    description:
      "Experiencia completa con corte, barba, lavado, styling y tiempo extra para cuidar cada detalle.",
    durationMinutes: 75,
    priceCents: 42000,
  },
];

const barbers = [
  {
    name: "Barbero ONE DAY",
    bio: "Disciplina, oficio y trato cercano.",
    specialties: ["Fade", "Corte clásico", "Barba"],
  },
  {
    name: "Barbero invitado",
    bio: "Espacio reservado para sumar equipo, agenda y especialidades cuando el negocio crezca.",
    specialties: ["Corte urbano", "Diseño", "Perfilado"],
  },
];

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const adminName = process.env.SEED_ADMIN_NAME?.trim() || "ONE DAY Admin";

  if (adminEmail && adminPassword) {
    if (adminPassword.length < 12) {
      console.warn("SEED_ADMIN_PASSWORD must be at least 12 characters. Skipping admin seed.");
    } else {
      const passwordHash = await bcrypt.hash(adminPassword, 12);
      await prisma.user.upsert({
        where: { email: adminEmail },
        update: {
          name: adminName,
          passwordHash,
          role: "SUPER_ADMIN",
          isActive: true,
        },
        create: {
          name: adminName,
          email: adminEmail,
          passwordHash,
          role: "SUPER_ADMIN",
          isActive: true,
        },
      });
      console.info(`Seed admin ensured for ${adminEmail}.`);
    }
  } else {
    console.warn(
      "Skipping admin seed. Set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, and optionally SEED_ADMIN_NAME."
    );
  }

  for (const service of services) {
    const existing = await prisma.service.findFirst({
      where: { name: service.name },
      select: { id: true },
    });

    if (existing) {
      await prisma.service.update({
        where: { id: existing.id },
        data: { ...service, isActive: true },
      });
    } else {
      await prisma.service.create({
        data: { ...service, isActive: true },
      });
    }
  }

  for (const barber of barbers) {
    const existing = await prisma.barber.findFirst({
      where: { name: barber.name },
      select: { id: true },
    });

    if (existing) {
      await prisma.barber.update({
        where: { id: existing.id },
        data: { ...barber, isActive: true },
      });
    } else {
      await prisma.barber.create({
        data: { ...barber, isActive: true },
      });
    }
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

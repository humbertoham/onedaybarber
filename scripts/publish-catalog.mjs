import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

const [file, flag, ...extra] = process.argv.slice(2);
if (!file || (flag && flag !== "--apply") || extra.length) {
  console.error("Usage: npm run db:catalog -- <approved-catalog.json> [--apply]");
  process.exit(1);
}

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/);
const name = z.string().trim().min(2).max(100);
const manifestSchema = z.object({
  barbers: z.array(z.object({
    id, name, bio: z.string().trim().max(500).optional(),
    specialties: z.array(z.string().trim().min(1).max(50)).max(12).default([]),
  }).strict()).min(1).max(100),
  services: z.array(z.object({
    id, name, description: z.string().trim().min(2).max(500), priceCents: z.int().min(0).max(10_000_000),
    displayOrder: z.int().min(0).max(10000).default(0),
  }).strict()).min(1).max(100),
}).strict().refine((data) => [data.barbers, data.services].every((items) =>
  new Set(items.map((entry) => entry.id)).size === items.length), "Use a unique ID for each barber and service.");

const prisma = new PrismaClient();
try {
  const manifest = manifestSchema.parse(JSON.parse(await readFile(file, "utf8")));
  const result = await prisma.$transaction(async (db) => {
    if (flag) await db.$executeRaw`LOCK TABLE "Barber", "Service" IN SHARE ROW EXCLUSIVE MODE`;
    const [settings, barbers, services] = await Promise.all([
      db.businessSettings.findUnique({ where: { id: 1 }, select: { weeklyHours: true } }),
      db.barber.findMany({ select: { id: true } }), db.service.findMany({ select: { id: true } }),
    ]);
    if (!Array.isArray(settings?.weeklyHours) || settings.weeklyHours.length === 0) {
      throw new Error("Set the approved operating hours in /admin/ajustes before publishing the catalog.");
    }
    function remaining(incoming, existing) {
      if (!existing.length) return incoming;
      const current = new Set(existing.map(({ id }) => id));
      if (existing.length === incoming.length && incoming.every(({ id }) => current.has(id))) return [];
      throw new Error("A catalog already exists with different IDs. Use /admin to manage those records.");
    }
    const newBarbers = remaining(manifest.barbers, barbers);
    const newServices = remaining(manifest.services, services);
    if (flag) {
      const published = { isActive: true };
      if (newBarbers.length) await db.barber.createMany({ data: newBarbers.map((entry) => ({ ...entry, ...published })) });
      if (newServices.length) await db.service.createMany({ data: newServices.map((entry) => ({ ...entry, ...published, durationMinutes: 60 })) });
    }
    return { barbers: newBarbers.length, services: newServices.length };
  });
  console.info(flag ? "Published approved catalog records." : "Catalog preview. No records were written.");
  console.info(result);
} catch (error) {
  console.error(error instanceof z.ZodError ? error.issues.map(({ path, message }) => path.join(".") + " " + message).join("\n")
    : error instanceof Error && !error.name.startsWith("Prisma") ? error.message : "Catalog initialization failed. Check the database connection and migrations.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

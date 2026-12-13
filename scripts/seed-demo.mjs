import { access } from "node:fs/promises";
import { demoBarbers, demoHaircuts, demoHours, demoPhotoSlots, demoServices } from "./demo-content.mjs";

const target = URL.canParse(process.env.DATABASE_URL ?? "") ? new URL(process.env.DATABASE_URL) : null;
const loopback = target && ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname);
const staging = target && /^[\w]+_demo$/.test(target.pathname.slice(1)) &&
  process.env.ONE_DAY_DEMO_DATABASE === target.host + target.pathname &&
  ["require", "verify-full"].includes(target.searchParams.get("sslmode"));
if (process.env.ONE_DAY_DEMO !== "1" || process.env.VERCEL_ENV === "production" ||
    !target || !["postgresql:", "postgres:"].includes(target.protocol) ||
    !((loopback && /^[\w]+_(demo|qa)$/.test(target.pathname.slice(1))) || staging) ||
    [...target.searchParams.keys()].some((key) => !["sslmode", "channel_binding"].includes(key)) || target.hash) {
  console.error("Select an isolated demo database and set ONE_DAY_DEMO=1. See docs/OPERATIONS.md for the accepted targets.");
  process.exit(1);
}

const photoFiles = new Set([
  ...demoServices.map(({ referencePhoto }) => referencePhoto), ...demoHaircuts.map(({ referencePhoto }) => referencePhoto),
  ...demoPhotoSlots.map((key) => key + ".webp"),
]);
for (const file of photoFiles) {
  try { await access(new URL("../public/images/editorial/" + file, import.meta.url)); }
  catch { console.error("Missing bundled demo photo " + file); process.exit(1); }
}

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient({ datasourceUrl: target.href });
class FreshHoursError extends Error {}
try {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(128772701)`;
    await tx.$queryRaw`SELECT id FROM "BusinessSettings" WHERE id = 1 FOR UPDATE`;
    const settings = await tx.businessSettings.findUnique({ where: { id: 1 } });
    if (settings?.demoSeededAt) return null;

    await tx.$executeRaw`LOCK TABLE "Barber", "Service", "HaircutStyle" IN SHARE ROW EXCLUSIVE MODE`;
    const counts = await Promise.all([tx.barber.count(), tx.service.count(), tx.haircutStyle.count()]);
    const maySetExampleHours = process.argv.includes("--fresh-hours");
    if (maySetExampleHours && (counts.some(Boolean) || await tx.user.count() || await tx.appointment.count() ||
        await tx.businessClosure.count() || (settings?.weeklyHours?.length && !matchesMigrationHours(settings.weeklyHours)))) {
      throw new FreshHoursError("--fresh-hours requires an unused database with the migration's default hours.");
    }

    await tx.businessSettings.upsert({
      where: { id: 1 }, create: { id: 1, weeklyHours: demoHours, bookingDays: 30, onlineBookingEnabled: true, demoSeededAt: new Date() },
      update: {
        demoSeededAt: new Date(), bookingReviewRequired: true,
        ...(maySetExampleHours || (Array.isArray(settings?.weeklyHours) && !settings.weeklyHours.length) ? { weeklyHours: demoHours } : {}),
        ...(maySetExampleHours ? { onlineBookingEnabled: true } : {}),
      },
    });

    const currentServices = await tx.service.findMany({ select: { id: true, name: true } });
    const serviceIds = new Map();
    let services = 0;
    let barbers = 0;
    let haircuts = 0;
    for (const item of demoServices) {
      const existing = currentServices.find((row) => row.id === item.id || nameKey(row.name) === nameKey(item.name));
      serviceIds.set(item.id, existing?.id ?? item.id);
      if (existing) continue;
      await tx.service.create({ data: item });
      services++;
    }
    const currentBarbers = await tx.barber.findMany({ select: { id: true, name: true } });
    for (const { serviceIds: handled, ...item } of demoBarbers) {
      if (currentBarbers.some((row) => row.id === item.id || nameKey(row.name) === nameKey(item.name))) continue;
      await tx.barber.create({ data: { ...item, services: { connect: handled.map((key) => ({ id: serviceIds.get(key) })) } } });
      barbers++;
    }
    const currentStyles = await tx.haircutStyle.findMany({ select: { id: true, name: true } });
    for (const item of demoHaircuts) {
      if (currentStyles.some((row) => row.id === item.id || nameKey(row.name) === nameKey(item.name))) continue;
      await tx.haircutStyle.create({ data: { ...item, serviceId: serviceIds.get(item.serviceId) } });
      haircuts++;
    }
    const photos = await tx.sitePhoto.createMany({
      data: demoPhotoSlots.map((id, displayOrder) => ({ id, displayOrder })), skipDuplicates: true,
    });
    return { services, barbers, haircuts, photoSlots: photos.count };
  }, { timeout: 30_000 });
  console.log(result ? JSON.stringify(result) : "Demo content already initialized. Existing edits and deletions were preserved.");
} catch (error) {
  console.error("Demo initialization stopped.", error instanceof FreshHoursError ? error.message : error.code ?? error.name);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

function nameKey(name) {
  return name.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-MX");
}

function matchesMigrationHours(hours) {
  return hours.length === 6 && [1, 2, 3, 4, 5, 6].every((day) =>
    hours.some((entry) => entry.day === day && entry.start === "11:00" && entry.end === "20:00"));
}

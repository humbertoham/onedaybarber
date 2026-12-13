import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { expect, chromium } from "@playwright/test";
import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";

if (process.env.ONE_DAY_VERIFY_LIVE !== "1") {
  console.error("Set ONE_DAY_VERIFY_LIVE=1 only on an explicitly authorized empty booking database.");
  process.exit(1);
}

if (!new URL(process.env.DATABASE_URL).hostname.endsWith(".neon.tech")) {
  throw new Error("Expected an authorized Neon database.");
}
const db = new PrismaClient();
const r2 = new S3Client({
  region: "auto", endpoint: "https://" + process.env.R2_ACCOUNT_ID + ".r2.cloudflarestorage.com",
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
  requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
});
const baseURL = "http://localhost:3295";
const key = randomUUID().slice(0, 12);
const marker = "QA " + key;
const resultDir = "test-results/live";
let stage = "database preflight";
let browser;
let server;
let staff;
let barber;
let secondBarber;
let service;
let photoKey;
let allowedFixtures = false;

function businessMonday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chihuahua", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts();
  const data = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const date = new Date(data.year + "-" + data.month + "-" + data.day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + 7 + ((8 - date.getUTCDay()) % 7));
  return date.toISOString().slice(0, 10);
}

async function start() {
  const candidate = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "localhost", "--port", "3295"], {
    env: { ...process.env, NEXT_PUBLIC_SITE_URL: baseURL }, stdio: "ignore", windowsHide: true,
  });
  server = candidate;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (candidate.exitCode !== null) throw Error("Production server stopped");
    try { if ((await fetch(baseURL + "/login")).ok) return; } catch {}
    await setTimeout(500);
  }
  throw Error("Production server did not start");
}

async function stop() {
  if (!server || server.exitCode !== null) return;
  const closed = new Promise((resolve) => server.once("close", resolve));
  server.kill();
  await closed;
}

async function status(response, expected, label) {
  const actual = response.status();
  if (actual !== expected) throw Error(label + " returned " + actual);
  return response;
}

async function readSlots(api, date, barberId = barber.id) {
  const params = new URLSearchParams({ date, barberId, serviceId: service.id });
  const response = await status(await api.get("/api/availability?" + params), 200, "availability");
  return (await response.json()).items.map(({ value }) => value);
}

try {
  const counts = await Promise.all([db.appointment.count(), db.customer.count(), db.service.count(), db.barber.count()]);
  if (counts.some(Boolean)) throw Error("Expected a fresh app schema with no real booking or catalog records");
  allowedFixtures = true;
  await mkdir(resultDir, { recursive: true });

  stage = "production startup";
  await start();
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL });
  const adminContext = await browser.newContext({ baseURL, viewport: { width: 1280, height: 940 } });
  const publicContext = await browser.newContext({ baseURL, viewport: { width: 390, height: 920 }, timezoneId: "Pacific/Auckland" });
  const page = await publicContext.newPage();
  staff = adminContext.request;

  stage = "configured administrator authentication";
  const login = await status(await staff.post("/api/auth/login", {
    data: { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
  }), 200, "configured login");
  const cookie = login.headers()["set-cookie"] ?? "";
  if (!["HttpOnly", "Path=/", "SameSite=lax"].every((flag) => cookie.toLowerCase().includes(flag.toLowerCase()))) {
    throw Error("Expected protected session cookie");
  }
  await status(await staff.get("/api/admin/settings"), 200, "staff session");
  await status(await page.request.get("/api/admin/appointments"), 401, "anonymous staff access");
  console.log("Configured administrator login, protected cookie and unauthorized access passed.");

  stage = "dedicated catalog fixtures";
  service = (await (await status(await staff.post("/api/admin/services", {
    data: { name: marker + " Servicio", description: "Verificación dedicada", priceCents: 22075, displayOrder: 3, isActive: true },
  }), 201, "test service")).json()).item;
  const addBarber = async (suffix) => (await (await status(await staff.post("/api/admin/barbers", {
    data: { name: marker + suffix, bio: "Verificación dedicada", specialties: ["Corte"], isActive: true },
  }), 201, "test barber")).json()).item;
  barber = await addBarber(" Barbero A");
  secondBarber = await addBarber(" Barbero B");

  stage = "live photo round trip";
  const buffer = await sharp({ create: { width: 100, height: 100, channels: 3, background: "#a36820" } }).png().toBuffer();
  const photoEndpoint = "/api/admin/barbers/" + barber.id + "/photo";
  const body = { multipart: { photo: { name: "one-day-live-qa.png", mimeType: "image/png", buffer } } };
  await status(await page.request.post(photoEndpoint, body), 401, "anonymous photo upload");
  const upload = await status(await staff.post(photoEndpoint, body), 200, "live photo upload");
  const { imageUrl } = await upload.json();
  photoKey = (await db.barber.findUniqueOrThrow({ where: { id: barber.id } })).photoKey;
  if (!photoKey || !imageUrl.endsWith("/" + photoKey)) throw Error("Photo reference mismatch");
  const delivered = await fetch(imageUrl);
  if (!delivered.ok || (await sharp(new Uint8Array(await delivered.arrayBuffer())).metadata()).format !== "webp") {
    throw Error("Public photo could not be decoded");
  }

  stage = "public booking and PostgreSQL readback";
  const date = businessMonday();
  await page.goto("/reservar");
  await page.getByRole("button", { name: new RegExp(service.name) }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: new RegExp(barber.name) }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Fecha de la cita").fill(date);
  await page.getByRole("button", { name: "11:00–12:00" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Nombre completo").fill(marker + " Cliente");
  await page.getByLabel("Teléfono").fill("5512121111");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Confirmar reservación" }).click();
  await expect(page.getByText("Confirmada", { exact: true })).toBeVisible({ timeout: 25_000 });
  await page.screenshot({ path: resultDir + "/booking.png", fullPage: true });
  const receiptURL = page.url();
  const first = await db.appointment.findFirstOrThrow({ where: { barberId: barber.id, startTime: "11:00" } });
  if (first.priceCents !== 22075 || first.startAt?.toISOString() !== date + "T17:00:00.000Z" ||
      first.paymentStatus !== "UNPAID" || (await readSlots(page.request, date)).includes("11:00")) {
    throw Error("Guest booking readback did not match");
  }
  const token = new URL(receiptURL).pathname.split("/").at(-1);
  const calendarFile = await status(await page.request.get("/api/appointments/calendar/" + token), 200, "download calendar");
  if (!(await calendarFile.text()).includes("DTSTART:" + date.replace(/-/g, "") + "T170000Z")) throw Error("ICS timezone mismatch");

  stage = "admin calendar and atomic rescheduling";
  const panel = await adminContext.newPage();
  await panel.goto("/admin/calendario");
  await panel.getByLabel("Fecha", { exact: true }).fill(date);
  await panel.getByRole("combobox", { name: "Barbero", exact: true }).selectOption({ label: barber.name });
  await expect(panel.getByRole("button", { name: new RegExp(marker + " Cliente") })).toBeVisible({ timeout: 20_000 });
  await panel.screenshot({ path: resultDir + "/calendar.png", fullPage: true });
  await status(await staff.patch("/api/admin/appointments/" + first.id, {
    data: { action: "reschedule", barberId: barber.id, date, time: "12:00" },
  }), 200, "admin reschedule");
  const moved = await readSlots(page.request, date);
  if (!moved.includes("11:00") || moved.includes("12:00")) throw Error("Availability after rescheduling is incorrect");

  stage = "Neon concurrency";
  const payload = (barberId, phone) => ({
    barberId, serviceId: service.id, date, time: "13:00", requestKey: randomUUID(), acceptedPolicy: true,
    customer: { fullName: marker + " Concurrente", phone },
  });
  const same = [payload(barber.id, "5512121112"), payload(barber.id, "5512121113"), payload(barber.id, "5512121114")];
  const separate = payload(secondBarber.id, "5512121115");
  const responses = await Promise.all([...same, separate].map((data) => page.request.post("/api/appointments", { data })));
  if (responses.slice(0, 3).map((result) => result.status()).sort().join(",") !== "201,409,409" ||
      responses[3].status() !== 201 || (await db.appointment.count({ where: { barberId: barber.id, startTime: "13:00" } })) !== 1) {
    throw Error("Concurrent booking did not serialize");
  }

  stage = "production restart, private link and cancellation";
  await stop();
  await start();
  await page.goto(receiptURL);
  await expect(page.getByText("12:00–13:00", { exact: true })).toBeVisible({ timeout: 20_000 });
  const photos = await (await status(await page.request.get("/api/barbers"), 200, "barber read after restart")).json();
  if (photos.items.find((item) => item.id === barber.id)?.imageUrl !== imageUrl) throw Error("Photo did not survive restart");
  await status(await page.request.post("/api/appointments/cancel", { data: { token } }), 200, "guest cancellation");
  if (!(await readSlots(page.request, date)).includes("12:00")) throw Error("Cancellation did not release slot");
  if ((await db.appointment.findUniqueOrThrow({ where: { id: first.id } })).status !== "CANCELLED") {
    throw Error("Cancellation did not persist");
  }
  await status(await staff.post("/api/auth/logout"), 200, "staff logout");
  await status(await staff.get("/api/admin/settings"), 401, "expired staff cookie after logout");
  await status(await staff.post("/api/auth/login", {
    data: { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
  }), 200, "staff login for cleanup");
  console.log("Live guest booking, admin rescheduling, concurrent slots, image delivery, restart, cancellation and logout passed.");
} catch {
  console.error("Live smoke verification failed at " + stage + ". Provider details withheld.");
  process.exitCode = 1;
} finally {
  try {
    if (allowedFixtures) {
      const dedicated = await db.barber.findMany({ where: { name: { in: [marker + " Barbero A", marker + " Barbero B"] } } });
      const ids = dedicated.map((item) => item.id);
      for (const item of dedicated) {
        if (!item.photoKey) continue;
        const removed = await staff.delete("/api/admin/barbers/" + item.id + "/photo");
        if (!removed.ok()) throw Error("Photo cleanup failed");
        try {
          await r2.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: item.photoKey }));
          throw Error("Test object is still present");
        } catch (error) {
          if (error.$metadata?.httpStatusCode !== 404) throw error;
        }
      }
      const { appointments, customers } = await db.$transaction(async (tx) => {
        const owned = await tx.appointment.findMany({
          where: { barberId: { in: ids }, customer: { fullName: { startsWith: marker } } },
          select: { id: true, customerId: true },
        });
        const appointments = await tx.appointment.deleteMany({ where: { id: { in: owned.map((row) => row.id) } } });
        const customers = await tx.customer.deleteMany({ where: { id: { in: owned.map((row) => row.customerId) },
          fullName: { startsWith: marker }, appointments: { none: {} } } });
        await tx.barber.deleteMany({ where: { id: { in: ids }, photoKey: null, appointments: { none: {} } } });
        await tx.service.deleteMany({ where: { name: marker + " Servicio", appointments: { none: {} }, photoKey: null } });
        return { appointments: appointments.count, customers: customers.count };
      });
      console.log("Dedicated test cleanup verified.", { appointments, customers, imageRemoved: Boolean(photoKey) });
    }
  } catch {
    console.error("Dedicated test cleanup could not be verified. Inspect only the test marker " + marker + ".");
    process.exitCode = 1;
  } finally {
    await browser?.close();
    await stop();
    await db.$disconnect();
    r2.destroy();
  }
}

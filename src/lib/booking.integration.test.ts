import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { passwordSessionTag, signToken } from "./jwt";
import { hash } from "./hash";
import { addDays, dbDate, instant } from "./scheduling";
import { getTodayInputValue } from "./utils";
import { POST as book } from "@/app/api/appointments/route";
import { POST as guestChange } from "@/app/api/appointments/reschedule/route";
import { POST as closeBusiness, DELETE as reopenBusiness } from "@/app/api/admin/settings/closures/route";
import { GET as publicServices } from "@/app/api/services/route";
import { POST as cancel } from "@/app/api/appointments/cancel/route";
import { GET as availability } from "@/app/api/availability/route";
import { GET as publicCalendar } from "@/app/api/availability/calendar/route";
import { GET as customers } from "@/app/api/admin/customers/route";
import { GET as photos } from "@/app/api/admin/photos/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as calendar } from "@/app/api/admin/calendar/route";
import { GET as dashboard } from "@/app/api/admin/dashboard/route";
import { PATCH as settings } from "@/app/api/admin/settings/route";
import { POST as createBarber } from "@/app/api/admin/barbers/route";
import { PATCH as editBarber } from "@/app/api/admin/barbers/[id]/route";
import { PATCH as schedule } from "@/app/api/admin/barbers/[id]/schedule/route";
import { POST as createService } from "@/app/api/admin/services/route";
import { PATCH as editService } from "@/app/api/admin/services/[id]/route";
import { POST as manual, GET as list } from "@/app/api/admin/appointments/route";
import { POST as managementLink } from "@/app/api/admin/appointments/[id]/cancellation-link/route";
import { PATCH as update } from "@/app/api/admin/appointments/[id]/route";
import type { AvailabilityMonth, AvailabilityTimes } from "./types";

const qaUrl = vi.hoisted(() => {
  const value = process.env.BOOKING_TEST_DATABASE_URL;
  if (!value) return undefined;
  const url = new URL(value);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || !/_qa$/.test(url.pathname)) {
    throw new Error("BOOKING_TEST_DATABASE_URL must point to a localhost database ending in _qa.");
  }
  return value;
});
vi.mock("./prisma", async () => {
  const { PrismaClient } = await import("@prisma/client");
  return { prisma: new PrismaClient({ datasourceUrl: qaUrl }) };
});
const run = describe.runIf(Boolean(qaUrl));
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const nextMonday = () => {
  const today = getTodayInputValue();
  return addDays(today, 7 + ((8 - dbDate(today).getUTCDay()) % 7));
};
const date = nextMonday();
const fixture = randomUUID().slice(0, 8);
const barberData = { name: "Barbería QA " + fixture, specialties: ["Fade"], isActive: true };
const serviceData = { name: "Corte QA " + fixture, priceCents: 18750, isActive: true };
const email = "qa-" + fixture + "@example.test";
const password = "local-fixture-password";
let barberA = "";
let barberB = "";
let serviceId = "";
let adminId = "";
let userId = "";
let session = "";
let adminCredentialTag = "";
let publicId = "";
let token = "";
let manualId = "";
let phone = 0;

function req(path: string, method = "GET", body?: unknown, auth = "") {
  return new NextRequest("http://localhost" + path, {
    method, headers: { "Content-Type": "application/json", ...(auth ? { cookie: "session=" + auth } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function booking(time: string, barberId = barberA, day = date) {
  return { date: day, time, serviceId, barberId, requestKey: randomUUID(), acceptedPolicy: true,
    customer: { fullName: "Cliente QA " + fixture, phone: "55" + fixture.replace(/[a-f]/g, "0").slice(0, 4) +
      String((1000 + phone++ + Number.parseInt(fixture.slice(-2), 16) * 13) % 10000).padStart(4, "0") } };
}

async function slots(barberId: string) {
  const response = await availability(req("/api/availability?" + new URLSearchParams({ date, barberId, serviceId })));
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const { items } = await response.json();
  return items.map((slot: { value: string }) => slot.value);
}

run("booking and administration on PostgreSQL", () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = "local-integration-test-only-key:" + fixture;
    const [admin, user] = await Promise.all([
      prisma.user.create({ data: { email, name: "QA Admin", role: "ADMIN", passwordHash: await hash(password) } }),
      prisma.user.create({ data: { email: "user-" + email, name: "QA User", passwordHash: await hash(password) } }),
    ]);
    adminId = admin.id;
    userId = user.id;
    adminCredentialTag = passwordSessionTag(admin.passwordHash);
    session = signToken({ sub: adminId, role: "ADMIN", credentialTag: adminCredentialTag });
  }, 20_000);

  afterAll(() => prisma.$disconnect());

  it("authenticates administrators and forbids missing or customer sessions", async () => {
    const invalid = await login(req("/api/auth/login", "POST", { email, password: "incorrect-local-password" }));
    expect(invalid.status).toBe(401);
    const response = await login(req("/api/auth/login", "POST", { email: email.toUpperCase(), password }));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/);
    for (const auth of ["", signToken({ sub: userId, role: "USER" }),
      signToken({ sub: adminId, role: "ADMIN", credentialTag: adminCredentialTag }, -1)]) {
      expect((await createBarber(req("/api/admin/barbers", "POST", barberData, auth))).status).toBe(401);
      expect((await list(req("/api/admin/appointments", "GET", undefined, auth))).status).toBe(401);
      expect((await customers(req("/api/admin/customers", "GET", undefined, auth))).status).toBe(401);
      expect((await photos(req("/api/admin/photos", "GET", undefined, auth))).status).toBe(401);
    }
  });

  it("invalidates the current admin session on logout and preserves another signed-in session", async () => {
    const token = signToken({ sub: adminId, role: "ADMIN", credentialTag: adminCredentialTag });
    expect(token).not.toBe(session);
    expect((await customers(req("/api/admin/customers", "GET", undefined, token))).status).toBe(200);
    const response = await logout(req("/api/auth/logout", "POST", {}, token));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/Max-Age=0/i);
    expect((await customers(req("/api/admin/customers", "GET", undefined, token))).status).toBe(401);
    expect((await customers(req("/api/admin/customers", "GET", undefined, session))).status).toBe(200);
  });

  it("reports unavailable authentication separately from invalid credentials", async () => {
    vi.stubEnv("JWT_SECRET", "");
    try {
      const response = await login(req("/api/auth/login", "POST", { email, password }));
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ error: "AUTH_UNAVAILABLE" });
      expect(response.headers.has("set-cookie")).toBe(false);
    } finally { vi.unstubAllEnvs(); }
  });

  it("rejects cross-origin mutations and caps repeated invalid administrator logins", async () => {
    const cross = req("/api/admin/barbers", "POST", barberData, session);
    cross.headers.set("Origin", "https://unrelated.example.test");
    expect((await createBarber(cross)).status).toBe(403);
    const body = { email: "unknown-" + email, password };
    for (let i = 0; i < 5; i++) expect((await login(req("/api/auth/login", "POST", body))).status).toBe(401);
    const rateLimited = await login(req("/api/auth/login", "POST", body));
    expect(rateLimited.status).toBe(429);
    expect(Number(rateLimited.headers.get("Retry-After"))).toBeGreaterThan(590);
  });

  it("creates and edits two barbers and one fixed-duration service", async () => {
    for (const name of ["A", "B"]) {
      const response = await createBarber(req("/api/admin/barbers", "POST", { ...barberData, name: barberData.name + " " + name }, session));
      expect(response.status).toBe(201);
      const { item } = await response.json();
      if (name === "A") barberA = item.id;
      else barberB = item.id;
    }
    expect((await editBarber(req("/api/admin/barbers", "PATCH", { ...barberData, bio: "Editado" }, session), context(barberA))).status).toBe(200);
    const response = await createService(req("/api/admin/services", "POST", { ...serviceData, durationMinutes: 30 }, session));
    const { item } = await response.json();
    expect(response.status).toBe(201);
    expect(item.durationMinutes).toBe(60);
    serviceId = item.id;
  });

  it("reserves without an account, uses cash, snapshots price, and replays the same request", async () => {
    const input = booking("11:00");
    const response = await book(req("/api/appointments", "POST", { ...input, priceCents: 1 }));
    const data = await response.json();
    expect(response.status).toBe(201);
    expect(data.item).toMatchObject({ startTime: "11:00", endTime: "12:00", status: "CONFIRMED", priceCents: 18750 });
    expect(data.item.customer).not.toHaveProperty("phone");
    publicId = data.item.id;
    token = data.cancellationUrl.split("/").pop();
    const stored = await prisma.appointment.findUniqueOrThrow({ where: { id: publicId }, include: { customer: true } });
    expect(stored).toMatchObject({ paymentMethod: "CASH", paymentStatus: "UNPAID", customer: { email: null, userId: null } });
    expect(stored.startAt).toEqual(instant(date, "11:00"));
    const replay = await book(req("/api/appointments", "POST", input));
    expect(replay.status).toBe(200);
    expect((await replay.json()).cancellationUrl).toBe(data.cancellationUrl);
    expect((await slots(barberA)).includes("11:00")).toBe(false);
  });

  it("rejects non-hourly, out-of-hours, past, inactive service, inactive barber and outside-window requests", async () => {
    expect((await book(req("/api/appointments", "POST", booking("11:30")))).status).toBe(400);
    expect((await book(req("/api/appointments", "POST", { ...booking("12:00"), paymentMethod: "CARD" }))).status).toBe(400);
    for (const [hour, day] of [["10:00", date], ["12:00", addDays(getTodayInputValue(), -1)], ["12:00", addDays(date, 100)]]) {
      expect((await book(req("/api/appointments", "POST", booking(hour, barberA, day)))).status).toBe(409);
    }
    await prisma.barber.update({ where: { id: barberB }, data: { isActive: false } });
    expect((await book(req("/api/appointments", "POST", booking("12:00", barberB)))).status).toBe(409);
    await prisma.barber.update({ where: { id: barberB }, data: { isActive: true } });
    await prisma.service.update({ where: { id: serviceId }, data: { isActive: false } });
    expect((await book(req("/api/appointments", "POST", booking("12:00")))).status).toBe(409);
    await prisma.service.update({ where: { id: serviceId }, data: { isActive: true } });
  });

  it("returns one same-barber winner and allows another barber concurrently", async () => {
    const sameBarber = [booking("12:00"), booking("12:00")];
    const differentBarber = booking("12:00", barberB);
    const responses = await Promise.all([...sameBarber, differentBarber].map((input) => book(req("/api/appointments", "POST", input))));
    expect(responses.slice(0, 2).map((response) => response.status).sort()).toEqual([201, 409]);
    expect(responses[2].status).toBe(201);
    expect((await responses.find((response) => response.status === 409)!.json()).error).toBe("SLOT_UNAVAILABLE");
  });

  it("excludes a database overlap with a legacy reservation and directly rejects a duplicate hour", async () => {
    const existing = await prisma.appointment.findUniqueOrThrow({ where: { id: publicId } });
    const shared = { customerId: existing.customerId, serviceId, barberId: barberA, appointmentDate: dbDate(date), priceCents: 18750 };
    await prisma.appointment.create({ data: { ...shared, hourly: false, startTime: "15:30", endTime: "16:30" } });
    expect((await book(req("/api/appointments", "POST", booking("16:00")))).status).toBe(409);
    await expect(prisma.appointment.create({ data: {
      ...shared, startTime: "16:00", endTime: "17:00", startAt: instant(date, "16:00"), endAt: instant(date, "17:00"),
    } })).rejects.toThrow(/exclusion constraint|Appointment_legacy_overlap|23P01/i);
    await expect(prisma.appointment.create({ data: {
      ...shared, startTime: "11:00", endTime: "12:00", startAt: instant(date, "11:00"), endAt: instant(date, "12:00"),
    } })).rejects.toThrow(/exclusion constraint|Appointment_hourly_overlap|23P01/i);
  });

  it("releases a cancelled reservation and creates a manual booking", async () => {
    expect((await cancel(req("/api/appointments/cancel", "POST", { token }))).status).toBe(200);
    expect(await slots(barberA)).toContain("11:00");
    const response = await manual(req("/api/admin/appointments", "POST", booking("11:00"), session));
    expect(response.status).toBe(201);
    manualId = (await response.json()).item.id;
  });

  it("replays concurrent requests with the same request key", async () => {
    const input = booking("19:00", barberB);
    const results = await Promise.all([input, input].map((data) => book(req("/api/appointments", "POST", data))));
    expect(results.map((response) => response.status).sort()).toEqual([200, 201]);
    const receipts = await Promise.all(results.map((response) => response.json()));
    expect(receipts[0].item.id).toBe(receipts[1].item.id);
    expect(receipts[0].confirmationUrl).toBe(receipts[1].confirmationUrl);
  });

  it("protects bookings on rescheduling and keeps the original price", async () => {
    expect((await editService(req("/api/admin/services", "PATCH", { ...serviceData, priceCents: 22300 }, session), context(serviceId))).status).toBe(200);
    const move = (time: string) => update(req("/api/admin/appointments", "PATCH", { action: "reschedule", barberId: barberB, date, time }, session), context(manualId));
    expect((await move("12:00")).status).toBe(409);
    expect((await move("13:00")).status).toBe(200);
    const row = await prisma.appointment.findUniqueOrThrow({ where: { id: manualId } });
    expect(row).toMatchObject({ barberId: barberB, startTime: "13:00", priceCents: 18750 });
  });

  it("edits a customer's contact details and generates a management link only for staff", async () => {
    const result = await update(req("/api/admin/appointments", "PATCH", {
      action: "customer", customer: { fullName: "Manual QA", phone: "5533344444" },
    }, session), context(manualId));
    expect((await result.json()).item.customer).toEqual({ fullName: "Manual QA", phone: "5533344444" });
    const directory = await customers(req("/api/admin/customers?search=5533344444", "GET", undefined, session));
    expect((await directory.json()).items).toContainEqual(expect.objectContaining({
      fullName: "Manual QA", phone: "5533344444", latest: { id: manualId, date },
    }));
    expect((await managementLink(req("/api/admin/appointments", "POST"), context(manualId))).status).toBe(401);
    const link = await managementLink(req("/api/admin/appointments", "POST", {}, session), context(manualId));
    expect(link.status).toBe(200);
    expect(new URL((await link.json()).url).pathname).toMatch(/^\/cancelar\/[A-Za-z0-9_-]{43}$/);
  });

  it("configures weekly lunch breaks and applies blocks and date overrides", async () => {
    const change = (input: unknown) => schedule(req("/api/admin/barbers", "PATCH", input, session), context(barberA));
    expect((await change({ action: "weekly", hours: [
      { day: 1, start: "11:00", end: "14:00" }, { day: 1, start: "15:00", end: "20:00" },
    ] })).status).toBe(200);
    expect((await book(req("/api/appointments", "POST", booking("14:00")))).status).toBe(409);
    expect((await change({ action: "block", from: date, to: date, interval: { start: "17:30", end: "18:00" } })).status).toBe(200);
    expect((await book(req("/api/appointments", "POST", booking("17:00")))).status).toBe(409);
    expect((await change({ action: "exception", date, hours: [{ start: "11:00", end: "20:00" }] })).status).toBe(200);
    expect(await slots(barberA)).toContain("14:00");
  });

  it("flags schedule conflicts and preserves confirmed appointments", async () => {
    const result = await schedule(req("/api/admin/barbers", "PATCH", {
      action: "block", from: date, to: date, interval: { start: "13:00", end: "14:00" },
    }, session), context(barberB));
    expect(result.status).toBe(409);
    expect((await result.json()).conflicts).toContain(manualId);
    const config = await prisma.businessSettings.findUniqueOrThrow({ where: { id: 1 } });
    const globalChange = await settings(req("/api/admin/settings", "PATCH", { ...config, weeklyHours: [] }, session));
    expect(globalChange.status).toBe(409);
    expect((await globalChange.json()).conflicts).toContain(manualId);
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: manualId } })).status).toBe("CONFIRMED");
  });

  it("retrieves day and week data and searches and filters reservations", async () => {
    for (const view of ["day", "week"]) {
      const response = await calendar(req("/api/admin/calendar?" + new URLSearchParams({ date, view, barberId: barberB }), "GET", undefined, session));
      expect(response.status).toBe(200);
      const result = await response.json();
      expect(result.columns).toHaveLength(view === "day" ? 1 : 7);
      expect(result.columns[0].hours).toHaveLength(24);
      expect(result.columns[0].hours.flatMap((hour: { items: { id: string }[] }) => hour.items).map((item: { id: string }) => item.id)).toContain(manualId);
    }
    const result = await list(req("/api/admin/appointments?" + new URLSearchParams({
      search: manualId, date, barberId: barberB, status: "CONFIRMED", paymentStatus: "UNPAID",
    }), "GET", undefined, session));
    expect((await result.json()).items.map((item: { id: string }) => item.id)).toEqual([manualId]);
  });

  it("separates paid cash from reservation state and rejects contradictory transitions", async () => {
    const before = await (await dashboard(req("/api/admin/dashboard", "GET", undefined, session))).json();
    const action = (name: string) => update(req("/api/admin/appointments", "PATCH", { action: name }, session), context(manualId));
    expect((await action("complete")).status).toBe(409);
    expect((await action("pay")).status).toBe(200);
    expect((await action("cancel")).status).toBe(409);
    expect((await action("noShow")).status).toBe(409);
    const after = await (await dashboard(req("/api/admin/dashboard", "GET", undefined, session))).json();
    expect(after.received - before.received).toBe(18750);
  });

  it("allows only one of simultaneous cancellation and cash registration", async () => {
    const created = await manual(req("/api/admin/appointments", "POST", booking("18:00", barberB), session));
    expect(created.status).toBe(201);
    const { item } = await created.json();
    const responses = await Promise.all(["pay", "cancel"].map((action) =>
      update(req("/api/admin/appointments", "PATCH", { action }, session), context(item.id))));
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const row = await prisma.appointment.findUniqueOrThrow({ where: { id: item.id } });
    expect(row.status === "CANCELLED" && row.paymentStatus === "PAID").toBe(false);
  });

  it("reschedules a guest's own reservation and preserves the price and link", async () => {
    const start = await book(req("/api/appointments", "POST", booking("13:00", barberA)));
    expect(start.status).toBe(201);
    const { item, cancellationUrl } = await start.json();
    const link = cancellationUrl.split("/").at(-1);
    const action = (token: string, body: object) => guestChange(req("/api/appointments/reschedule", "POST", { token, date, ...body }));
    expect((await action("A".repeat(43), { action: "slots" })).status).toBe(404);
    expect((await action(link, { action: "move", time: "12:00" })).status).toBe(409);
    expect((await action(link, { action: "move", time: "14:00" })).status).toBe(200);
    expect(await slots(barberA)).toContain("13:00");
    expect(await slots(barberA)).not.toContain("14:00");
    const stored = await prisma.appointment.findUniqueOrThrow({ where: { id: item.id } });
    expect(stored).toMatchObject({ startTime: "14:00", priceCents: 22300, paymentStatus: "UNPAID" });
    expect((await cancel(req("/api/appointments/cancel", "POST", { token: link }))).status).toBe(200);
  });

  it("rejects a holiday with affected reservations and restores a reopened day", async () => {
    const future = addDays(date, 7);
    const url = "/api/admin/settings/closures";
    expect((await closeBusiness(req(url, "POST", { date }, session))).status).toBe(409);
    expect((await closeBusiness(req(url, "POST", { date: future }, session))).status).toBe(200);
    try {
      expect((await book(req("/api/appointments", "POST", booking("11:00", barberB, future)))).status).toBe(409);
    } finally {
      expect((await reopenBusiness(req(url + "?date=" + future, "DELETE", undefined, session))).status).toBe(200);
    }
    const result = await availability(req("/api/availability?" + new URLSearchParams({ barberId: barberB, serviceId, date: future })));
    expect((await result.json()).items.map((item: { value: string }) => item.value)).toContain("11:00");
  });

  it("summarizes live monthly availability and returns only public times for each filter", async () => {
    const future = addDays(date, 7);
    const closedDay = addDays(future, 1);
    const path = "/api/availability/calendar";
    const closures = "/api/admin/settings/closures";
    const change = (hours: { start: string; end: string }[]) =>
      schedule(req("/api/admin/barbers", "PATCH", { action: "exception", date: future, hours }, session), context(barberA));
    const month = async (barberId?: string, day = future) => {
      const response = await publicCalendar(req(path + "?" + new URLSearchParams({
        serviceId, month: day.slice(0, 7), ...(barberId ? { barberId } : {}),
      })));
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      const result: AvailabilityMonth = await response.json();
      expect(result.days.every(({ date }) => date >= result.today && date <= result.lastDate)).toBe(true);
      return new Map(result.days.map(({ date, status }) => [date, status]));
    };
    const times = async (barberId?: string) => {
      const response = await publicCalendar(req(path + "?" + new URLSearchParams({
        serviceId, date: future, ...(barberId ? { barberId } : {}),
      })));
      expect(response.status).toBe(200);
      return await response.json() as AvailabilityTimes;
    };
    expect((await change([{ start: "11:00", end: "12:00" }])).status).toBe(200);
    expect((await month(barberA)).get(future)).toBe("available");
    expect((await times(barberA)).slots).toEqual([{
      id: "11:00", value: "11:00", label: "11:00–12:00", isAvailable: true, barberId: barberA, barberIds: [barberA],
    }]);
    const week = await publicCalendar(req(path + "?" + new URLSearchParams({ serviceId, barberId: barberA, week: future })));
    const weekData: AvailabilityMonth = await week.json();
    expect(week.status).toBe(200);
    expect(weekData.days[0]).toEqual({ date: future, count: 1, status: "available" });
    expect(weekData.days).toHaveLength(7);
    expect((await times()).slots.find(({ value }) => value === "11:00")?.barberIds).toEqual(expect.arrayContaining([barberA, barberB]));

    const reserved = await book(req("/api/appointments", "POST", booking("11:00", barberA, future)));
    expect(reserved.status).toBe(201);
    const reference = (await reserved.json()).cancellationUrl.split("/").at(-1);
    expect((await month(barberA)).get(future)).toBe("full");
    expect(await times(barberA)).toMatchObject({ status: "full", slots: [] });
    expect((await month()).get(future)).toBe("available");
    const assigned = (await times()).slots.find(({ value }) => value === "11:00");
    expect(assigned?.barberId).toBeTruthy();
    expect(assigned?.barberId).not.toBe(barberA);
    expect((await cancel(req("/api/appointments/cancel", "POST", { token: reference }))).status).toBe(200);
    expect((await month(barberA)).get(future)).toBe("available");
    expect((await change([])).status).toBe(200);
    expect((await month(barberA)).get(future)).toBe("unavailable");

    expect((await closeBusiness(req(closures, "POST", { date: closedDay }, session))).status).toBe(200);
    try {
      expect((await month(undefined, closedDay)).get(closedDay)).toBe("closed");
    } finally {
      expect((await reopenBusiness(req(closures + "?date=" + closedDay, "DELETE", undefined, session))).status).toBe(200);
    }
    expect((await month(undefined, closedDay)).get(closedDay)).toBe("available");
  });

  it("validates calendar periods and skips dates outside the existing booking window", async () => {
    const path = "/api/availability/calendar?serviceId=" + serviceId;
    for (const period of ["", "&month=2026-13", "&date=2026-02-30", "&week=2026-12-08", "&month=2026-12&date=2026-12-07", "&month=2026-12&days=180"]) {
      expect((await publicCalendar(req(path + period))).status).toBe(400);
    }
    const response = await publicCalendar(req(path + "&month=1900-01"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ days: [], today: getTodayInputValue() });
  });

  it("sorts and deactivates services without changing existing quotes", async () => {
    const result = await createService(req("/api/admin/services", "POST", {
      name: "Primero " + fixture, priceCents: 10000, isActive: true, displayOrder: 1, description: "Primero",
    }, session));
    const first = (await result.json()).item;
    await editService(req("/api/admin/services", "PATCH", { ...serviceData, displayOrder: 2 }, session), context(serviceId));
    const items = (await (await publicServices()).json()).items as Array<{ id: string }>;
    expect(items.findIndex((item) => item.id === first.id)).toBeLessThan(items.findIndex((item) => item.id === serviceId));
    await editService(req("/api/admin/services", "PATCH", { ...first, isActive: false }, session), context(first.id));
    const active = (await (await publicServices()).json()).items as Array<{ id: string }>;
    expect(active.some((item) => item.id === first.id)).toBe(false);
  });

  it("allows completing or marking a past visit as no-show and preserves history on deactivation", async () => {
    const other = await prisma.appointment.findUniqueOrThrow({ where: { id: publicId } });
    const ids: string[] = [];
    for (const startTime of ["11:00", "12:00"]) {
      const row = await prisma.appointment.create({ data: {
        hourly: false, barberId: barberB, serviceId, customerId: other.customerId, priceCents: 18750,
        appointmentDate: dbDate(addDays(getTodayInputValue(), -3)), startTime, endTime: startTime === "11:00" ? "12:00" : "13:00",
      } });
      ids.push(row.id);
    }
    const response = await createBarber(req("/api/admin/barbers", "POST", { ...barberData, name: "History " + fixture }, session));
    const { item: history } = await response.json();
    await prisma.appointment.updateMany({ where: { id: { in: ids } }, data: { barberId: history.id } });
    for (const [index, action] of ["complete", "noShow"].entries()) {
      expect((await update(req("/api/admin/appointments", "PATCH", { action }, session), context(ids[index]))).status).toBe(200);
    }
    expect((await editBarber(req("/api/admin/barbers", "PATCH", { ...barberData, isActive: false }, session), context(history.id))).status).toBe(200);
    expect(await prisma.appointment.count({ where: { barberId: history.id } })).toBe(2);
  });
});

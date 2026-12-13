import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSelfCancellationDeadline, hashCancellationToken } from "@/lib/appointment-tokens";
import {
  ALL_HOURS, OCCUPIED, UNRESOLVED, addDays, bookingWindow, dateSchema, idSchema, hourSchema, dbDate, dateKey, shiftMonth,
  instant, overlaps, slotState, storedRange, weekSchema, hoursSchema, withinHours,
  intervalSchema, type WeeklyHours, type Interval,
} from "@/lib/scheduling";
import { getTodayInputValue } from "@/lib/utils";
import { BUSINESS_TIME_ZONE } from "@/lib/constants";
import { isDemoEnvironment, onlineBookingOpen } from "@/lib/booking-publication";
import type { AvailabilityDay, AvailabilityMonth, AvailabilitySlot, AvailabilityTimes } from "@/lib/types";

type Db = Prisma.TransactionClient;
const settingsId = 1;

export class BarbershopError extends Error {
  constructor(public code: string, message: string, public status = 409, public conflicts?: string[]) {
    super(message);
  }
}

const unavailable = () => new BarbershopError("SLOT_UNAVAILABLE", "Ese horario ya no está disponible. Elige otro horario.");
const missing = () => new BarbershopError("NOT_FOUND", "No se encontró el registro.", 404);
const changed = () => new BarbershopError("STALE_APPOINTMENT", "La cita cambió. Actualiza sus datos e inténtalo de nuevo.");
const customerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).regex(/^\+?[\d ().-]+$/).transform((value) => value.replace(/\D/g, ""))
    .pipe(z.string().min(10).max(15)),
});
export const slotSchema = z.object({ barberId: idSchema, date: dateSchema, time: hourSchema });
export const bookingSchema = slotSchema.extend({
  serviceId: idSchema,
  requestKey: z.uuid(),
  customer: customerSchema,
  notes: z.string().trim().max(400).optional(),
});
export const serviceMutationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  details: z.string().trim().max(1800).nullish(),
  category: z.string().trim().max(40).transform((value) => value.replace(/\s+/gu, " ") || null).nullish(),
  priceCents: z.int().min(0).max(10_000_000),
  displayOrder: z.int().min(0).max(10000).optional(),
  isActive: z.boolean(),
  isBookable: z.boolean().optional(),
  photoAlt: z.string().trim().max(180).nullish(),
  approveDemo: z.boolean().optional(),
});
export const barberMutationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  bio: z.string().trim().max(500).optional(),
  specialties: z.array(z.string().trim().min(1).max(50)).max(12),
  isActive: z.boolean(),
  isBookable: z.boolean().optional(),
  displayOrder: z.int().min(0).max(10000).optional(),
  serviceIds: z.array(idSchema).max(500).nullable().optional(),
  approveDemo: z.boolean().optional(),
});
const businessPhoneSchema = z.string().trim().max(30).regex(/^\+?[\d ().-]+$/).refine((value) => {
  const digits = value.replace(/\D/g, "").length;
  return digits >= 10 && digits <= 15;
});

function socialUrl(...hosts: string[]) {
  return z.string().trim().max(300).refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password && !url.port && hosts.includes(url.hostname);
    } catch { return false; }
  }).nullish();
}

export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: businessPhoneSchema,
  address: z.string().trim().min(3).max(300),
  whatsappNumber: businessPhoneSchema.nullish(),
  instagramUrl: socialUrl("instagram.com", "www.instagram.com"),
  facebookUrl: socialUrl("facebook.com", "www.facebook.com"),
  bookingDays: z.int().min(1).max(180),
  cancellationHours: z.int().min(0).max(168),
  weeklyHours: weekSchema,
  onlineBookingEnabled: z.boolean().optional(),
  approveBooking: z.boolean().optional(),
});
export const appointmentUpdateSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("customer"), customer: customerSchema }),
  slotSchema.extend({ action: z.literal("reschedule") }),
  z.object({ action: z.enum(["confirm", "cancel", "complete", "noShow", "pay"]) }),
]);
export const scheduleSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("weekly"), hours: weekSchema.nullable() }),
  z.object({ action: z.literal("exception"), date: dateSchema, hours: hoursSchema.nullable(), reason: z.string().trim().max(200).optional() }),
  z.object({ action: z.literal("block"), from: dateSchema, to: dateSchema, interval: intervalSchema, reason: z.string().trim().max(200).optional() }),
  z.object({ action: z.literal("unblock"), id: idSchema }),
]);
export const appointmentFilters = z.object({
  date: dateSchema.optional(), barberId: idSchema.optional(),
  status: z.enum(["PENDING", "PENDING_PAYMENT", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "PENDING", "FAILED", "EXPIRED", "REFUNDED"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export const appointmentInclude = {
  barber: { select: { id: true, name: true } },
  service: { select: { id: true, name: true } },
  customer: { select: { fullName: true, phone: true } },
} satisfies Prisma.AppointmentInclude;
type Appointment = Prisma.AppointmentGetPayload<{ include: typeof appointmentInclude }>;

export function adminAppointment(row: Appointment) {
  return {
    id: row.id, date: dateKey(row.appointmentDate), startTime: row.startTime, endTime: row.endTime,
    status: row.status, paymentStatus: row.paymentStatus, paymentMethod: row.paymentMethod,
    priceCents: row.priceCents, notes: row.notes, barber: row.barber, service: row.service, customer: row.customer,
  };
}

export function publicAppointment(row: Appointment) {
  const { id, date, startTime, endTime, status, priceCents, barber, service, customer } = adminAppointment(row);
  return { id, date, startTime, endTime, status, priceCents, barber, service, customer: { fullName: customer.fullName } };
}

export async function getSettings(db: Db = prisma) {
  const settings = await db.businessSettings.findUniqueOrThrow({ where: { id: settingsId } });
  return { ...settings, weeklyHours: weekSchema.parse(settings.weeklyHours) };
}

async function lockSettings(tx: Db, write = false) {
  if (write) await tx.$queryRaw`SELECT id FROM "BusinessSettings" WHERE id = 1 FOR UPDATE`;
  else await tx.$queryRaw`SELECT id FROM "BusinessSettings" WHERE id = 1 FOR SHARE`;
  return getSettings(tx);
}

async function lockBarbers(tx: Db, ids: string[]) {
  const distinct = [...new Set(ids)];
  const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Barber" WHERE id IN (${Prisma.join(distinct)}) ORDER BY id FOR UPDATE`;
  if (locked.length !== distinct.length) throw missing();
}

type Settings = Awaited<ReturnType<typeof getSettings>>;
type BarberSchedule = { id: string; isActive: boolean; weeklyHours: Prisma.JsonValue };

export async function loadAvailability(
  db: Db, barbers: BarberSchedule[], from: string, to: string, settings: Settings, ignoreId?: string, now?: Date,
) {
  const ids = barbers.map((barber) => barber.id);
  const dates = { gte: dbDate(from), lte: dbDate(to) };
  const [reservations, blocks, exceptions, closures] = await Promise.all([
    db.appointment.findMany({
      where: { barberId: { in: ids }, appointmentDate: dates, status: { in: [...OCCUPIED] },
        id: ignoreId ? { not: ignoreId } : undefined },
      select: { barberId: true, appointmentDate: true, startTime: true, endTime: true },
    }),
      db.blockedSlot.findMany({
        where: { barberId: { in: ids }, blockDate: dates },
        select: { barberId: true, blockDate: true, startTime: true, endTime: true },
      }),
      db.scheduleException.findMany({
        where: { barberId: { in: ids }, date: dates },
        select: { barberId: true, date: true, hours: true },
      }),
    db.businessClosure.findMany({ where: { date: dates }, select: { date: true } }),
  ]);

  const key = (barberId: string, date: Date) => barberId + "/" + dateKey(date);
  const groupedReservations = new Map<string, Interval[]>();
  const groupedBlocks = new Map<string, Interval[]>();
  for (const entry of reservations) {
    const index = key(entry.barberId, entry.appointmentDate);
    const day = groupedReservations.get(index) ?? [];
    day.push(storedRange(entry));
    groupedReservations.set(index, day);
  }
  for (const entry of blocks) {
    const index = key(entry.barberId, entry.blockDate);
    const day = groupedBlocks.get(index) ?? [];
    day.push(storedRange(entry));
    groupedBlocks.set(index, day);
  }
  const exceptionMap = new Map(exceptions.map((entry) => [key(entry.barberId, entry.date), hoursSchema.parse(entry.hours)]));
  const weekly = new Map(barbers.map((barber) => [barber.id, barber.weeklyHours === null ? null : weekSchema.parse(barber.weeklyHours)]));
  const closedDates = new Set(closures.map(({ date }) => dateKey(date)));
  const openWeekdays = new Set(settings.weeklyHours.map(({ day }) => day));
  const checkedAt = now ?? new Date();

  function state(barber: BarberSchedule, date: string, range: Interval, ignoreReservations = false) {
    const index = barber.id + "/" + date;
    return slotState({
      date, range, business: settings.weeklyHours, barber: weekly.get(barber.id) ?? null,
      exception: exceptionMap.get(index), reservations: ignoreReservations ? [] : groupedReservations.get(index) ?? [],
      blocks: closedDates.has(date) ? [{ start: "00:00", end: "24:00" }] : groupedBlocks.get(index) ?? [],
      active: barber.isActive, bookingDays: settings.bookingDays, now: checkedAt,
    });
  }
  return { state, isClosed: (date: string) => closedDates.has(date) || !openWeekdays.has(dbDate(date).getUTCDay()) };
}

function publicTime({ start, end }: Interval) {
  return { id: start, value: start, label: start + "–" + end, isAvailable: true };
}

function eligibleBarber(serviceId: string, internal = false): Prisma.BarberWhereInput {
  return {
    isActive: true, isBookable: internal ? undefined : true, isDemo: internal || isDemoEnvironment() ? undefined : false,
    OR: [{ restrictServices: false }, { services: { some: { id: serviceId } } }],
  };
}

function eligibleService(id: string, internal = false): Prisma.ServiceWhereInput {
  return { id, isActive: true, isBookable: internal ? undefined : true, isDemo: internal || isDemoEnvironment() ? undefined : false };
}

export async function getAvailableSlots(input: { barberId: string; serviceId: string; date: string; ignoreId?: string }, internal = false) {
  const { barberId, serviceId, date, ignoreId } = input;
  const [settings, barber, service] = await Promise.all([
    getSettings(), prisma.barber.findFirst({ where: { id: barberId, ...eligibleBarber(serviceId, internal) } }),
    prisma.service.findFirst({ where: eligibleService(serviceId, internal), select: { id: true } }),
  ]);
  if (!barber || !service || (!internal && !onlineBookingOpen(settings))) return [];
  const { state } = await loadAvailability(prisma, [barber], date, date, settings, ignoreId);
  return ALL_HOURS.filter((range) => state(barber, date, range) === "available").map(publicTime);
}

type CalendarCriteria = { serviceId: string; barberId?: string };
type CalendarQuery = CalendarCriteria & ({ month: string } | { week: string } | { date: string });

export async function getPublicCalendar(query: CalendarQuery): Promise<AvailabilityMonth | AvailabilityTimes> {
  const now = new Date();
  const [settings, service, barbers] = await Promise.all([
    getSettings(),
    prisma.service.findFirst({ where: eligibleService(query.serviceId), select: { id: true } }),
    prisma.barber.findMany({
      where: { id: query.barberId, ...eligibleBarber(query.serviceId) },
      select: { id: true, isActive: true, weeklyHours: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }, { id: "asc" }],
    }),
  ]);
  if (!onlineBookingOpen(settings)) throw bookingClosed();
  if (!service || (query.barberId && !barbers.length)) {
    throw new BarbershopError("CATALOG_CHANGED", "El servicio o barbero ya no está disponible. Actualiza la página y vuelve a elegir.", 404);
  }

  const window = bookingWindow(settings.bookingDays, now);
  const first = "month" in query ? query.month + "-01" : "week" in query ? query.week : query.date;
  const last = "month" in query ? addDays(shiftMonth(query.month, 1) + "-01", -1)
    : "week" in query ? addDays(query.week, 6) : query.date;
  const from = first < window.today ? window.today : first;
  const to = last > window.lastDate ? window.lastDate : last;
  if (from > to) {
    return "date" in query ? { ...window, status: "unavailable", slots: [] } : { ...window, days: [] };
  }

  const { state, isClosed } = await loadAvailability(prisma, barbers, from, to, settings, undefined, now);

  function dayAvailability(date: string, summaryOnly: boolean) {
    const slots: AvailabilitySlot[] = [];
    if (isClosed(date)) return { status: "closed" as const, slots, count: 0 };
    let count = 0;
    let hasBookedHour = false;
    for (const range of ALL_HOURS) {
      const eligible: string[] = [];
      for (const barber of barbers) {
        const slot = state(barber, date, range);
        if (slot === "available") {
          eligible.push(barber.id);
          if (summaryOnly) break;
        }
        if (!hasBookedHour && slot === "occupied" && state(barber, date, range, true) === "available") {
          hasBookedHour = true;
        }
      }
      if (eligible.length) {
        count++;
        if (!summaryOnly) slots.push({ ...publicTime(range), barberId: eligible[0], barberIds: eligible });
      }
    }
    const status = count ? "available" : hasBookedHour ? "full" : "unavailable";
    return { status, slots, count } as const;
  }

  if ("date" in query) {
    const { status, slots } = dayAvailability(query.date, false);
    return { ...window, status, slots };
  }

  const days: AvailabilityDay[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const { status, count } = dayAvailability(date, true);
    days.push({ date, status, count });
  }
  return { ...window, days };
}

const bookingClosed = () => new BarbershopError("ONLINE_BOOKING_CLOSED", "La agenda en línea está cerrada por el momento.", 409);

async function verifySlot(tx: Db, input: z.infer<typeof slotSchema> & { serviceId: string }, settings: Settings, internal: boolean, ignoreId?: string) {
  if (!internal && !onlineBookingOpen(settings)) throw bookingClosed();
  await tx.$queryRaw`SELECT id FROM "Service" WHERE id = ${input.serviceId} FOR SHARE`;
  const [barber, service] = await Promise.all([
    tx.barber.findFirst({ where: { id: input.barberId, ...eligibleBarber(input.serviceId, internal) } }),
    tx.service.findFirst({ where: eligibleService(input.serviceId, internal) }),
  ]);
  if (!barber || !service) throw unavailable();
  const range = ALL_HOURS.find(({ start }) => start === input.time)!;
  const { state } = await loadAvailability(tx, [barber], input.date, input.date, settings, ignoreId);
  if (state(barber, input.date, range) !== "available") throw unavailable();

  const startAt = instant(input.date, range.start);
  const slot = {
    barberId: barber.id,
    appointmentDate: dbDate(input.date),
    startTime: range.start,
    endTime: range.end,
    startAt,
    endAt: instant(input.date, range.end),
    cancellationDeadlineAt: new Date(startAt.getTime() - settings.cancellationHours * 3_600_000),
    hourly: true,
    scheduledTimeZone: BUSINESS_TIME_ZONE,
  };
  return { slot, priceCents: service.priceCents };
}

function keyedHash(value: string, encoding: "hex" | "base64url") {
  return createHmac("sha256", process.env.JWT_SECRET!).update(value).digest(encoding);
}

function requestToken(id: string, key: string) {
  return keyedHash("appointment-link:" + id + ":" + key, "base64url");
}

export async function createAppointment(input: z.infer<typeof bookingSchema>, actorId?: string) {
  const requestKey = actorId ? actorId + ":" + input.requestKey : input.requestKey;
  const requestHash = keyedHash("appointment-request:" + JSON.stringify(input), "hex");
  const replay = (row: Appointment) => {
    if (row.requestHash !== requestHash) throw new BarbershopError("REQUEST_REUSED", "La solicitud anterior ya se procesó. Revisa tu reservación antes de crear otra.");
    return { row, token: requestToken(row.id, requestKey), replayed: true };
  };

  try {
    return await prisma.$transaction(async (tx) => {
      // Serialize matching request keys even if a retry changes the barber.
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${requestKey}, 0))`;
      const existing = await tx.appointment.findUnique({ where: { requestKey }, include: appointmentInclude });
      if (existing) return replay(existing);

      const settings = await lockSettings(tx);
      await lockBarbers(tx, [input.barberId]);
      const { slot, priceCents } = await verifySlot(tx, input, settings, !!actorId);
      const customer = await tx.customer.create({
        data: { ...input.customer, normalizedPhone: input.customer.phone },
      });
      const row = await tx.appointment.create({
        data: {
          ...slot, priceCents, serviceId: input.serviceId, requestKey, requestHash, notes: input.notes,
          status: "CONFIRMED", paymentMethod: "CASH", paymentStatus: "UNPAID",
          customerId: customer.id,
        },
        include: appointmentInclude,
      });
      const token = requestToken(row.id, requestKey);
      await tx.appointmentCancellationToken.create({
        data: { appointmentId: row.id, tokenHash: hashCancellationToken(token), expiresAt: slot.startAt },
      });
      return { row, token, replayed: false };
    }, { maxWait: 8_000, timeout: 12_000 });
  } catch (error) {
    return mapSchedulingError(error);
  }
}

export function mapSchedulingError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2034" || (error.code === "P2004" &&
        /23P01|Appointment_(hourly|legacy)_overlap/i.test(error.message + JSON.stringify(error.meta))))) throw unavailable();
  if (error instanceof Error && /23P01|Appointment_(hourly|legacy)_overlap/i.test(error.message)) throw unavailable();
  throw error;
}

function appointmentGuard(current: Appointment) {
  return {
    id: current.id, updatedAt: current.updatedAt, status: current.status, paymentStatus: current.paymentStatus,
    barberId: current.barberId, appointmentDate: current.appointmentDate, startTime: current.startTime,
    customerId: current.customerId,
  };
}

export function canReschedule(current: Pick<Appointment, "status" | "paymentStatus" | "cancellationDeadlineAt" | "appointmentDate" | "startTime">) {
  return current.status === "CONFIRMED" && current.paymentStatus === "UNPAID" &&
    (current.cancellationDeadlineAt ?? getSelfCancellationDeadline(current.appointmentDate, current.startTime)) > new Date();
}

export async function moveAppointment(tx: Db, current: Appointment, input: z.infer<typeof slotSchema>, guest = false) {
  if (current.status !== "CONFIRMED") throw changed();
  const settings = await lockSettings(tx);
  await lockBarbers(tx, [current.barberId, input.barberId]);
  if (guest && !canReschedule(current)) {
    throw new BarbershopError("CHANGE_UNAVAILABLE", "El plazo para reprogramar esta cita ha vencido.");
  }
  const { slot } = await verifySlot(tx, { ...input, serviceId: current.serviceId }, settings, !guest, current.id);
  const result = await tx.appointment.updateMany({ where: appointmentGuard(current), data: slot });
  if (!result.count) throw changed();
  await tx.appointmentCancellationToken.updateMany({
    where: { appointmentId: current.id, usedAt: null }, data: { expiresAt: slot.startAt },
  });
}

export async function updateAppointment(id: string, input: z.infer<typeof appointmentUpdateSchema>, actorId: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      const current = await tx.appointment.findUnique({ where: { id }, include: appointmentInclude });
      if (!current) throw missing();
      const guard = appointmentGuard(current);

      if (input.action === "reschedule") {
        await moveAppointment(tx, current, input);
      } else if (input.action === "customer") {
        if (!["CONFIRMED", "PENDING"].includes(current.status)) throw changed();
        // Legacy appointments may share a customer. Preserve other appointments' contact details.
        const customer = await tx.customer.create({ data: { ...input.customer, normalizedPhone: input.customer.phone } });
        const updated = await tx.appointment.updateMany({
          where: guard, data: { customerId: customer.id },
        });
        if (!updated.count) throw changed();
      } else {
        const start = current.startAt ?? instant(dateKey(current.appointmentDate), current.startTime);
        const now = new Date();
        const paid = current.paymentStatus === "PAID";
        const targets = {
          confirm: ["PENDING", "PENDING_PAYMENT"],
          cancel: ["CONFIRMED", "PENDING", "PENDING_PAYMENT"],
          complete: ["CONFIRMED"],
          noShow: ["CONFIRMED"],
          pay: ["CONFIRMED", "COMPLETED"],
        };
        const eligible = targets[input.action].includes(current.status) &&
          ((input.action !== "cancel" && input.action !== "noShow") || !paid) &&
          (input.action !== "pay" || (current.paymentMethod === "CASH" && current.paymentStatus === "UNPAID")) &&
          (!["complete", "noShow"].includes(input.action) || start <= now);
        if (!eligible) throw new BarbershopError("INVALID_TRANSITION", "La cita ya no admite ese cambio. Revisa su estado y su pago.");

        // Confirming a legacy hold must use current availability and cannot
        // activate a retired payment hold.
        if (input.action === "confirm") {
          if (current.status !== "PENDING" || current.paymentMethod !== "CASH" || start <= now) throw changed();
          const settings = await lockSettings(tx);
          await lockBarbers(tx, [current.barberId]);
          await tx.$queryRaw`SELECT id FROM "Service" WHERE id = ${current.serviceId} FOR SHARE`;
          const barber = await tx.barber.findUniqueOrThrow({ where: { id: current.barberId } });
          const service = await tx.service.findUniqueOrThrow({ where: { id: current.serviceId } });
          const date = dateKey(current.appointmentDate);
          const { state } = await loadAvailability(tx, [barber], date, date, settings, id);
          if (!service.isActive || state(barber, date, storedRange(current)) !== "available") throw unavailable();
        }

        const mutation: Prisma.AppointmentUpdateManyMutationInput = {
          confirm: { status: "CONFIRMED" as const },
          cancel: { status: "CANCELLED" as const, cancelledAt: now, cancelledBy: actorId },
          complete: { status: "COMPLETED" as const },
          noShow: { status: "NO_SHOW" as const },
          pay: { paymentStatus: "PAID" as const, paidAt: now },
        }[input.action];
        const updated = await tx.appointment.updateMany({ where: guard, data: mutation });
        if (!updated.count) throw changed();
      }
      return tx.appointment.findUniqueOrThrow({ where: { id }, include: appointmentInclude });
    });
  } catch (error) {
    return mapSchedulingError(error);
  }
}

export async function listAppointments(filters: z.infer<typeof appointmentFilters>) {
  const { page, date, barberId, status, paymentStatus, search } = filters;
  const where: Prisma.AppointmentWhereInput = {
    appointmentDate: date ? dbDate(date) : undefined, barberId, status, paymentStatus,
    OR: search ? [
      { id: { equals: search } },
      { customer: { fullName: { contains: search, mode: "insensitive" } } },
      { customer: { phone: { contains: search } } },
      ...(/\d{3}/.test(search) ? [{ customer: { normalizedPhone: { contains: search.replace(/\D/g, "") } } }] : []),
    ] : undefined,
  };
  const [rows, total] = await Promise.all([
    prisma.appointment.findMany({
      where, include: appointmentInclude, skip: (page - 1) * 40, take: 40,
      orderBy: [{ appointmentDate: "desc" }, { startTime: "asc" }, { id: "asc" }],
    }),
    prisma.appointment.count({ where }),
  ]);
  return { items: rows.map(adminAppointment), total, page };
}

export function barberData({ serviceIds, approveDemo, ...data }: z.infer<typeof barberMutationSchema>) {
  return {
    ...data, isDemo: approveDemo ? false : undefined, restrictServices: serviceIds === undefined ? undefined : serviceIds !== null,
    services: serviceIds === undefined ? undefined : { set: (serviceIds ?? []).map((id) => ({ id })) },
  };
}

export async function updateBarber(id: string, data: z.infer<typeof barberMutationSchema>) {
  return prisma.$transaction(async (tx) => {
    await lockBarbers(tx, [id]);
    if (!data.isActive) {
      const barber = await tx.barber.findUniqueOrThrow({ where: { id } });
      if (barber.isActive) await protectAppointments(tx, { barberId: id }, () => true);
    }
    if (data.serviceIds) {
      const eligible = await tx.service.count({ where: { id: { in: data.serviceIds } } });
      if (eligible !== new Set(data.serviceIds).size) throw missing();
      await protectAppointments(tx, { barberId: id, serviceId: { notIn: data.serviceIds } }, () => true);
    }
    return tx.barber.update({ where: { id }, data: barberData(data), include: { services: { select: { id: true } } } });
  });
}

async function protectAppointments(
  tx: Db, where: Prisma.AppointmentWhereInput,
  affected: (row: { id: string; barberId: string; appointmentDate: Date; startTime: string; endTime: string }) => boolean,
) {
  const upcoming = await tx.appointment.findMany({
    where: { status: { in: [...UNRESOLVED] }, appointmentDate: { gte: dbDate(getTodayInputValue()) }, ...where },
    select: { id: true, barberId: true, appointmentDate: true, startTime: true, endTime: true },
  });
  const now = new Date();
  const conflict = upcoming.filter((row) => instant(dateKey(row.appointmentDate), storedRange(row).end) > now && affected(row));
  if (conflict.length) {
    throw new BarbershopError("SCHEDULE_CONFLICT",
      "Hay citas en este horario. Reprograma o cancela esas citas antes de guardar el cambio.",
      409, conflict.map((row) => row.id));
  }
}

export async function changeSchedule(id: string, input: z.infer<typeof scheduleSchema>) {
  return prisma.$transaction(async (tx) => {
    const settings = await lockSettings(tx);
    await lockBarbers(tx, [id]);
    const barber = await tx.barber.findUniqueOrThrow({ where: { id } });
    const weekly = barber.weeklyHours === null ? null : weekSchema.parse(barber.weeklyHours);
    if (input.action === "weekly") {
      const exceptions = await tx.scheduleException.findMany({ where: { barberId: id, date: { gte: dbDate(getTodayInputValue()) } } });
      const byDate = new Map(exceptions.map((entry) => [dateKey(entry.date), hoursSchema.parse(entry.hours)]));
      await protectAppointments(tx, { barberId: id }, (row) => {
        const date = dateKey(row.appointmentDate);
        const range = storedRange(row);
        const exception = byDate.get(date);
        return withinHours(date, range, settings.weeklyHours, weekly, exception) &&
          !withinHours(date, range, settings.weeklyHours, input.hours, exception);
      });
      await tx.barber.update({ where: { id }, data: { weeklyHours: input.hours ?? Prisma.DbNull } });
    } else if (input.action === "exception") {
      const date = dbDate(input.date);
      const key = { barberId: id, date };
      const old = await tx.scheduleException.findUnique({ where: { barberId_date: key } });
      await protectAppointments(tx, { barberId: id, appointmentDate: date }, (row) => {
        const range = storedRange(row);
        return withinHours(input.date, range, settings.weeklyHours, weekly, old ? hoursSchema.parse(old.hours) : undefined) &&
          !withinHours(input.date, range, settings.weeklyHours, weekly, input.hours ?? undefined);
      });
      if (input.hours === null) await tx.scheduleException.deleteMany({ where: key });
      else await tx.scheduleException.upsert({
        where: { barberId_date: key }, create: { ...key, hours: input.hours, reason: input.reason },
        update: { hours: input.hours, reason: input.reason ?? null },
      });
    } else if (input.action === "block") {
      const from = dbDate(input.from);
      const to = dbDate(input.to);
      const days = (to.getTime() - from.getTime()) / 86_400_000;
      if (days < 0 || days > 365 || input.from < getTodayInputValue()) {
        throw new BarbershopError("INVALID_RANGE", "Elige un período desde hoy de hasta 366 días.", 400);
      }
      await protectAppointments(tx, { barberId: id, appointmentDate: { gte: from, lte: to } },
        (row) => overlaps(storedRange(row), input.interval));
      const same = await tx.blockedSlot.findMany({
        where: { barberId: id, blockDate: { gte: from, lte: to },
          startTime: input.interval.start, endTime: input.interval.end }, select: { blockDate: true },
      });
      const existing = new Set(same.map((row) => dateKey(row.blockDate)));
      await tx.blockedSlot.createMany({
        data: Array.from({ length: days + 1 }, (_, day) => ({
          barberId: id, blockDate: new Date(from.getTime() + day * 86_400_000),
          startTime: input.interval.start, endTime: input.interval.end, reason: input.reason,
        })).filter((entry) => !existing.has(dateKey(entry.blockDate))),
      });
    } else {
      await tx.blockedSlot.deleteMany({ where: { id: input.id, barberId: id } });
    }
  });
}

export async function updateSettings({ approveBooking, ...input }: z.infer<typeof settingsSchema>) {
  return prisma.$transaction(async (tx) => {
    const settings = await lockSettings(tx, true);
    const [barbers, exceptions] = await Promise.all([
      tx.barber.findMany({ select: { id: true, weeklyHours: true } }),
      tx.scheduleException.findMany({ where: { date: { gte: dbDate(getTodayInputValue()) } } }),
    ]);
    const hours = new Map(barbers.map((barber) => [barber.id, barber.weeklyHours === null ? null : weekSchema.parse(barber.weeklyHours)]));
    const overrides = new Map(exceptions.map((entry) => [entry.barberId + "/" + dateKey(entry.date), hoursSchema.parse(entry.hours)]));
    await protectAppointments(tx, {}, (row) => {
      const date = dateKey(row.appointmentDate);
      const range = storedRange(row);
      const weekly: WeeklyHours | null = hours.get(row.barberId) ?? null;
      const override = overrides.get(row.barberId + "/" + date);
      return withinHours(date, range, settings.weeklyHours, weekly, override) &&
        !withinHours(date, range, input.weeklyHours, weekly, override);
    });
    if (input.onlineBookingEnabled && settings.bookingReviewRequired && !isDemoEnvironment() && !approveBooking) {
      throw new BarbershopError("BOOKING_REVIEW_REQUIRED", "Confirma que revisaste el catálogo y los horarios para abrir la agenda.");
    }
    if (approveBooking) {
      const [demoStaff, demoServices, ready] = await Promise.all([
        tx.barber.count({ where: { isActive: true, isBookable: true, isDemo: true } }),
        tx.service.count({ where: { isActive: true, isBookable: true, isDemo: true } }),
        tx.service.findMany({
          where: { isActive: true, isBookable: true, isDemo: false }, select: { id: true },
        }),
      ]);
      const activeBarbers = await tx.barber.count({
        where: { isActive: true, isBookable: true, isDemo: false,
          OR: [{ restrictServices: false }, { services: { some: { id: { in: ready.map(({ id }) => id) } } } }] },
      });
      if (demoStaff || demoServices || !ready.length || !activeBarbers || !input.weeklyHours.length) {
        throw new BarbershopError("BOOKING_REVIEW_REQUIRED", "Revisa o desactiva los ejemplos y configura un servicio, un barbero y un horario antes de abrir la agenda.");
      }
    }
    return tx.businessSettings.update({ where: { id: settingsId }, data: { ...input, bookingReviewRequired: approveBooking ? false : undefined } });
  });
}


export async function changeBusinessClosure(date: string, close?: { reason?: string }) {
  if (date < getTodayInputValue()) throw new BarbershopError("INVALID_DATE", "Elige una fecha a partir de hoy.", 400);
  const day = dbDate(date);
  await prisma.$transaction(async (tx) => {
    await lockSettings(tx, true);
    if (!close) {
      await tx.businessClosure.deleteMany({ where: { date: day } });
      return;
    }
    await protectAppointments(tx, { appointmentDate: day }, () => true);
    await tx.businessClosure.upsert({
      where: { date: day }, create: { date: day, reason: close.reason },
      update: { reason: close.reason ?? null },
    });
  });
}

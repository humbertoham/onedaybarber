import {
  AppointmentPaymentMethod,
  AppointmentPaymentStatus,
  AppointmentStatus,
  CustomerPenaltyStatus,
  CustomerPenaltyType,
  Prisma,
} from "@prisma/client";
import { z } from "zod";
import { logAdminAudit } from "@/lib/admin-audit";
import { createCancellationTokenRecord } from "@/lib/appointment-cancellation";
import { getAppointmentStartDate } from "@/lib/appointment-tokens";
import { BUSINESS_HOURS } from "@/lib/constants";
import { linkUserToCustomerProfile } from "@/lib/customer-account";
import {
  buildCustomerIdentityWhere,
  findCustomerBlockingPenalty,
  normalizeEmail,
  normalizePhone,
} from "@/lib/customer-identity";
import { prisma } from "@/lib/prisma";
import {
  BLOCKING_APPOINTMENT_STATUSES,
  SchedulingConflictError,
  assertSlotIsAvailable,
  doTimeRangesOverlap,
  findOverlappingActiveAppointment,
  findOverlappingBlockedSlot,
  getAppointmentDateTimeRange,
} from "@/lib/scheduling";
import { getTodayInputValue } from "@/lib/utils";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const OPEN_MINUTES = BUSINESS_HOURS.openMinutes;
const CLOSE_MINUTES = BUSINESS_HOURS.closeMinutes;
export const PAYMENT_HOLD_MINUTES = 30;
const CANCELLATION_DEADLINE_HOURS = 3;
const BLOCKING_STATUSES = [...BLOCKING_APPOINTMENT_STATUSES];

// Re-export so existing callers (and tests) keep importing from "@/lib/barbershop".
export {
  BLOCKING_APPOINTMENT_STATUSES,
  SchedulingConflictError,
  assertSlotIsAvailable,
  doTimeRangesOverlap,
  findOverlappingActiveAppointment,
  findOverlappingBlockedSlot,
  getAppointmentDateTimeRange,
};

const appointmentInclude = {
  customer: {
    include: {
      penalties: {
        where: { status: CustomerPenaltyStatus.PENDING },
        orderBy: { createdAt: "desc" as const },
      },
    },
  },
  barber: true,
  service: true,
  penalties: {
    where: { status: CustomerPenaltyStatus.PENDING },
    orderBy: { createdAt: "desc" as const },
  },
  payments: {
    orderBy: { createdAt: "desc" as const },
    take: 3,
  },
  cancellationTokens: {
    select: { id: true, expiresAt: true, usedAt: true },
    orderBy: { createdAt: "desc" as const },
    take: 3,
  },
} satisfies Prisma.AppointmentInclude;

type DbClient = Prisma.TransactionClient | typeof prisma;

export type AppointmentInput = {
  userId?: string | null;
  serviceId: string;
  barberId: string;
  date: string;
  time: string;
  customer: {
    fullName: string;
    phone: string;
    email?: string | null;
    notes?: string | null;
  };
  notes?: string | null;
  paymentMethod?: AppointmentPaymentMethod;
  acceptedPolicy?: boolean;
};

export type BlockedSlotInput = {
  barberId: string;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string | null;
};

export class BarbershopError extends Error {
  constructor(
    public code:
      | "INVALID_INPUT"
      | "BARBER_NOT_FOUND"
      | "BARBER_HAS_APPOINTMENTS"
      | "SERVICE_NOT_FOUND"
      | "OUTSIDE_BUSINESS_HOURS"
      | "PAST_APPOINTMENT"
      | "SLOT_UNAVAILABLE"
      | "DUPLICATE_APPOINTMENT"
      | "BLOCKED_SLOT_CONFLICT"
      | "CUSTOMER_LOCKED"
      | "APPOINTMENT_NOT_FOUND"
      | "BLOCKED_SLOT_NOT_FOUND"
      | "PENALTY_NOT_FOUND",
    message: string = code
  ) {
    super(message);
  }
}

function emptyToUndefined(value: unknown) {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

export const createAppointmentSchema = z.object({
  serviceId: z.string().min(1),
  barberId: z.string().min(1),
  date: z.string().regex(DATE_RE),
  time: z.string().regex(TIME_RE),
  customer: z.object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(10).max(24),
    email: z.preprocess(emptyToUndefined, z.string().trim().email().optional()),
    notes: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  }),
  notes: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  paymentMethod: z
    .nativeEnum(AppointmentPaymentMethod)
    .optional()
    .default(AppointmentPaymentMethod.CASH),
  acceptedPolicy: z.boolean().optional(),
});

export const blockedSlotSchema = z.object({
  barberId: z.string().min(1),
  date: z.string().regex(DATE_RE),
  startTime: z.string().regex(TIME_RE),
  endTime: z.string().regex(TIME_RE),
  reason: z.preprocess(emptyToUndefined, z.string().trim().max(240).optional()),
});

export const penaltyStatusSchema = z.object({
  status: z.nativeEnum(CustomerPenaltyStatus),
  resolutionNote: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
});

export const serviceMutationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  durationMinutes: z.coerce.number().int().min(5).max(240),
  priceCents: z.coerce.number().int().min(0).max(1000000),
  isActive: z.boolean().optional(),
});

export const barberMutationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  bio: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  specialties: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((value) => {
      if (!value) return [];
      const raw = Array.isArray(value) ? value : value.split(",");
      return raw.map((item) => item.trim()).filter(Boolean).slice(0, 12);
    }),
  isActive: z.boolean().optional(),
});

export function dateStringToDbDate(date: string) {
  if (!isValidDateString(date)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_DATE");
  }
  return new Date(`${date}T00:00:00.000Z`);
}

export function dbDateToDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function isValidDateString(value: string) {
  if (!DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function timeToMinutes(time: string) {
  if (!TIME_RE.test(time)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_TIME");
  }
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function formatSlotLabel(time: string) {
  const [hourRaw, minute] = time.split(":").map(Number);
  const suffix = hourRaw >= 12 ? "PM" : "AM";
  const hour = hourRaw % 12 || 12;
  return `${hour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
) {
  return timeToMinutes(startA) < timeToMinutes(endB) && timeToMinutes(endA) > timeToMinutes(startB);
}

export function isOpenBusinessDate(date: string) {
  const day = dateStringToDbDate(date).getUTCDay();
  return day >= 1 && day <= 6;
}

export function isInsideBusinessHours(date: string, startTime: string, durationMinutes: number) {
  if (!isOpenBusinessDate(date)) return false;
  const start = timeToMinutes(startTime);
  const end = start + durationMinutes;
  return start >= OPEN_MINUTES && end <= CLOSE_MINUTES;
}

export function isAppointmentInPast(date: string, startTime: string, now = new Date()) {
  return getAppointmentStartDate(date, startTime).getTime() <= now.getTime();
}

export function generateCandidateSlots(date: string, durationMinutes: number) {
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) return [];
  if (!isOpenBusinessDate(date)) return [];

  const slots: Array<{ value: string; label: string; endTime: string }> = [];
  for (
    let start = OPEN_MINUTES;
    start + durationMinutes <= CLOSE_MINUTES;
    start += durationMinutes
  ) {
    const value = minutesToTime(start);
    slots.push({
      value,
      label: formatSlotLabel(value),
      endTime: minutesToTime(start + durationMinutes),
    });
  }
  return slots;
}

function getPaymentHoldCutoff() {
  return new Date(Date.now() - PAYMENT_HOLD_MINUTES * 60_000);
}

export function getCancellationDeadline(date: string, startTime: string) {
  return new Date(
    getAppointmentStartDate(date, startTime).getTime() -
      CANCELLATION_DEADLINE_HOURS * 60 * 60_000
  );
}

export async function expireOldPendingPaymentAppointments(db: DbClient = prisma) {
  const cutoff = getPaymentHoldCutoff();

  // Capture the affected ids first so we can audit each one. We deliberately
  // do NOT touch appointments whose payment was already approved/refunded;
  // the filter `paymentStatus: PENDING` keeps us out of those rows. If the
  // Mercado Pago webhook arrives after this sweep, `appointment-payments.ts`
  // will re-validate slot availability before reactivating the booking.
  const expiringAppointments = await db.appointment.findMany({
    where: {
      status: AppointmentStatus.PENDING_PAYMENT,
      paymentStatus: AppointmentPaymentStatus.PENDING,
      createdAt: { lt: cutoff },
    },
    select: { id: true },
  });

  let expiredAppointments = 0;
  if (expiringAppointments.length > 0) {
    const ids = expiringAppointments.map((row) => row.id);
    const result = await db.appointment.updateMany({
      where: { id: { in: ids } },
      data: {
        status: AppointmentStatus.CANCELLED,
        paymentStatus: AppointmentPaymentStatus.EXPIRED,
        cancelledAt: new Date(),
        cancelledBy: "SYSTEM",
        cancellationReason: "Pago en linea expirado antes de confirmarse.",
      },
    });
    expiredAppointments = result.count;

    // Audit each expiration so the admin timeline reflects automatic
    // cancellations. Best-effort: failures are caught inside logAdminAudit.
    await Promise.all(
      ids.map((appointmentId) =>
        logAdminAudit(db, {
          actorId: null,
          action: "APPOINTMENT_CANCELLED_BY_ADMIN",
          entityType: "Appointment",
          entityId: appointmentId,
          metadata: {
            reason: "PENDING_PAYMENT_EXPIRED",
            cutoffMinutes: PAYMENT_HOLD_MINUTES,
          },
        })
      )
    );
  }

  const payments = await db.appointmentPayment.updateMany({
    where: {
      status: AppointmentPaymentStatus.PENDING,
      createdAt: { lt: cutoff },
    },
    data: {
      status: AppointmentPaymentStatus.EXPIRED,
    },
  });

  return { appointments: expiredAppointments, payments: payments.count };
}

async function getUnavailableIntervals(
  db: DbClient,
  barberId: string,
  date: string
) {
  await expireOldPendingPaymentAppointments(db);

  const dbDate = dateStringToDbDate(date);
  const [appointments, blockedSlots] = await Promise.all([
    db.appointment.findMany({
      where: {
        barberId,
        appointmentDate: dbDate,
        status: { in: BLOCKING_STATUSES },
      },
      select: { startTime: true, endTime: true },
    }),
    db.blockedSlot.findMany({
      where: { barberId, blockDate: dbDate },
      select: { startTime: true, endTime: true },
    }),
  ]);

  return [...appointments, ...blockedSlots];
}

export function isSlotAvailableAgainstIntervals(
  startTime: string,
  endTime: string,
  intervals: Array<{ startTime: string; endTime: string }>
) {
  return !intervals.some((interval) =>
    intervalsOverlap(startTime, endTime, interval.startTime, interval.endTime)
  );
}

export async function getServices() {
  return prisma.service.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }] });
}

export async function getActiveServices() {
  return prisma.service.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function getBarbers() {
  return prisma.barber.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }] });
}

export async function getActiveBarbers() {
  return prisma.barber.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
}

export async function getAvailableSlots(barberId: string, serviceId: string, date: string) {
  if (!isValidDateString(date)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_DATE");
  }

  const [barber, service] = await Promise.all([
    prisma.barber.findFirst({ where: { id: barberId, isActive: true } }),
    prisma.service.findFirst({ where: { id: serviceId, isActive: true } }),
  ]);

  if (!barber) throw new BarbershopError("BARBER_NOT_FOUND");
  if (!service) throw new BarbershopError("SERVICE_NOT_FOUND");

  const candidates = generateCandidateSlots(date, service.durationMinutes);
  const unavailable = await getUnavailableIntervals(prisma, barberId, date);

  return candidates
    .filter((slot) => isSlotAvailableAgainstIntervals(slot.value, slot.endTime, unavailable))
    .map((slot) => ({
      id: `${date}-${barberId}-${serviceId}-${slot.value}`,
      label: slot.label,
      value: slot.value,
      endTime: slot.endTime,
      isAvailable: true,
    }));
}

async function ensureSlotIsAvailable(
  db: DbClient,
  barberId: string,
  date: string,
  startTime: string,
  endTime: string
) {
  // Phase 8: opportunistically expire stale PENDING_PAYMENT rows so they
  // do not keep a slot reserved indefinitely, then delegate the
  // appointment + blocked-slot conflict re-check to `assertSlotIsAvailable`.
  // Calling this from inside a Serializable transaction makes the read
  // and the subsequent write atomic — two concurrent bookings cannot both
  // pass the check on the same slot.
  await expireOldPendingPaymentAppointments(db);
  try {
    await assertSlotIsAvailable(db, {
      barberId,
      appointmentDate: dateStringToDbDate(date),
      startTime,
      endTime,
    });
  } catch (error) {
    if (error instanceof SchedulingConflictError) {
      throw new BarbershopError("SLOT_UNAVAILABLE");
    }
    throw error;
  }
}

export async function createAppointment(rawInput: AppointmentInput) {
  const sessionUserId =
    typeof rawInput.userId === "string" && rawInput.userId.trim()
      ? rawInput.userId.trim()
      : null;
  const input = createAppointmentSchema.parse(rawInput);

  return prisma.$transaction(
    async (tx) => {
      const [barber, service] = await Promise.all([
        tx.barber.findFirst({ where: { id: input.barberId, isActive: true } }),
        tx.service.findFirst({ where: { id: input.serviceId, isActive: true } }),
      ]);

      if (!barber) throw new BarbershopError("BARBER_NOT_FOUND");
      if (!service) throw new BarbershopError("SERVICE_NOT_FOUND");
      if (isAppointmentInPast(input.date, input.time)) {
        throw new BarbershopError("PAST_APPOINTMENT", "PAST_APPOINTMENT");
      }
      if (!isInsideBusinessHours(input.date, input.time, service.durationMinutes)) {
        throw new BarbershopError("OUTSIDE_BUSINESS_HOURS");
      }

      const candidateSlots = generateCandidateSlots(input.date, service.durationMinutes);
      const slot = candidateSlots.find((candidate) => candidate.value === input.time);
      if (!slot) throw new BarbershopError("OUTSIDE_BUSINESS_HOURS");

      const accountUser = sessionUserId
        ? await tx.user.findUnique({
            where: { id: sessionUserId },
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              isActive: true,
            },
          })
        : null;
      const linkedUser = accountUser?.isActive ? accountUser : null;
      const displayPhone = input.customer.phone.trim();
      const normalizedPhone = normalizePhone(displayPhone);
      const normalizedEmail = normalizeEmail(linkedUser?.email ?? input.customer.email);

      const lockedCustomer = await findCustomerBlockingPenalty(tx, {
        phone: normalizedPhone || displayPhone,
        email: normalizedEmail,
        userId: linkedUser?.id ?? null,
      });
      if (lockedCustomer?.penalties.length) {
        throw new BarbershopError("CUSTOMER_LOCKED", "CUSTOMER_HAS_PENDING_PENALTY");
      }

      const customer = linkedUser
        ? await linkUserToCustomerProfile(tx, linkedUser, {
            fullName: input.customer.fullName,
            phone: displayPhone,
            email: linkedUser.email,
            notes: input.customer.notes,
          })
        : await (async () => {
            const identityWhere = buildCustomerIdentityWhere({
              phone: normalizedPhone || displayPhone,
              email: normalizedEmail,
            });
            const existingCustomer = await tx.customer.findFirst({
              where: identityWhere.length ? { OR: identityWhere } : { phone: displayPhone },
              select: { id: true },
            });

            return existingCustomer
              ? tx.customer.update({
                  where: { id: existingCustomer.id },
                  data: {
                    fullName: input.customer.fullName.trim(),
                    phone: displayPhone,
                    normalizedPhone: normalizedPhone || null,
                    email: normalizedEmail,
                    normalizedEmail,
                    notes: input.customer.notes?.trim() || undefined,
                  },
                })
              : tx.customer.create({
                  data: {
                    fullName: input.customer.fullName.trim(),
                    phone: displayPhone,
                    normalizedPhone: normalizedPhone || null,
                    email: normalizedEmail,
                    normalizedEmail,
                    notes: input.customer.notes?.trim() || undefined,
                  },
                });
          })();

      const duplicateAppointment = await tx.appointment.findFirst({
        where: {
          customerId: customer.id,
          barberId: barber.id,
          serviceId: service.id,
          appointmentDate: dateStringToDbDate(input.date),
          startTime: input.time,
          status: { in: BLOCKING_STATUSES },
        },
        select: { id: true },
      });
      if (duplicateAppointment) {
        throw new BarbershopError("DUPLICATE_APPOINTMENT", "DUPLICATE_APPOINTMENT");
      }

      await ensureSlotIsAvailable(tx, input.barberId, input.date, input.time, slot.endTime);

      const isOnlinePayment =
        input.paymentMethod === AppointmentPaymentMethod.MERCADO_PAGO;

      const appointment = await tx.appointment.create({
        data: {
          customerId: customer.id,
          barberId: barber.id,
          serviceId: service.id,
          appointmentDate: dateStringToDbDate(input.date),
          startTime: input.time,
          endTime: slot.endTime,
          notes: input.notes?.trim() || input.customer.notes?.trim() || null,
          paymentMethod: input.paymentMethod,
          paymentStatus: isOnlinePayment
            ? AppointmentPaymentStatus.PENDING
            : AppointmentPaymentStatus.UNPAID,
          status: isOnlinePayment
            ? AppointmentStatus.PENDING_PAYMENT
            : AppointmentStatus.PENDING,
          cancellationDeadlineAt: getCancellationDeadline(input.date, input.time),
          // TODO Phase 6: add approved-provider reminders and DB-level overlap protection.
        },
        include: appointmentInclude,
      });

      const cancellationToken = await createCancellationTokenRecord(tx, {
        id: appointment.id,
        appointmentDate: appointment.appointmentDate,
        startTime: appointment.startTime,
      });

      await logAdminAudit(tx, {
        actorId: linkedUser?.id ?? null,
        action: "BOOKING_CREATED",
        entityType: "Appointment",
        entityId: appointment.id,
        metadata: {
          customerId: customer.id,
          barberId: barber.id,
          serviceId: service.id,
          paymentMethod: appointment.paymentMethod,
          status: appointment.status,
        },
      });

      return {
        ...appointment,
        cancellationToken,
        hasCancellationToken: true,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

export type AppointmentFilters = {
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: AppointmentStatus;
  barberId?: string;
  paymentMethod?: AppointmentPaymentMethod;
  paymentStatus?: AppointmentPaymentStatus;
  search?: string;
};

export async function getAppointments(filters: AppointmentFilters = {}) {
  const where: Prisma.AppointmentWhereInput = {};
  if (filters.date) where.appointmentDate = dateStringToDbDate(filters.date);
  if (filters.dateFrom || filters.dateTo) {
    where.appointmentDate = {
      ...(filters.dateFrom ? { gte: dateStringToDbDate(filters.dateFrom) } : {}),
      ...(filters.dateTo ? { lte: dateStringToDbDate(filters.dateTo) } : {}),
    };
  }
  if (filters.status) where.status = filters.status;
  if (filters.barberId) where.barberId = filters.barberId;
  if (filters.paymentMethod) where.paymentMethod = filters.paymentMethod;
  if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;
  if (filters.search?.trim()) {
    const search = filters.search.trim();
    where.customer = {
      OR: [
        { fullName: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
      ],
    };
  }

  const appointments = await prisma.appointment.findMany({
    where,
    include: appointmentInclude,
    orderBy: [{ appointmentDate: "desc" }, { startTime: "asc" }],
    take: 200,
  });

  const now = new Date();
  return appointments.map((appointment) => {
    const hasCancellationToken = appointment.cancellationTokens.some(
      (token) => !token.usedAt && token.expiresAt > now
    );
    const { cancellationTokens, ...rest } = appointment;
    return { ...rest, hasCancellationToken };
  });
}

export async function updateAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus,
  cancellationReason?: string | null,
  options: { actorId?: string | null } = {}
) {
  const existing = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      customerId: true,
      noShowFeeCents: true,
      status: true,
    },
  });
  if (!existing) throw new BarbershopError("APPOINTMENT_NOT_FOUND");

  const allowedTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
    PENDING: [
      AppointmentStatus.CONFIRMED,
      AppointmentStatus.CANCELLED,
      AppointmentStatus.NO_SHOW,
    ],
    PENDING_PAYMENT: [
      AppointmentStatus.CONFIRMED,
      AppointmentStatus.CANCELLED,
      AppointmentStatus.NO_SHOW,
    ],
    CONFIRMED: [
      AppointmentStatus.COMPLETED,
      AppointmentStatus.CANCELLED,
      AppointmentStatus.NO_SHOW,
    ],
    COMPLETED: [],
    CANCELLED: [],
    NO_SHOW: [],
  };

  if (!allowedTransitions[existing.status].includes(status)) {
    throw new BarbershopError("INVALID_INPUT", "INVALID_STATUS_TRANSITION");
  }

  return prisma.$transaction(async (tx) => {
    await tx.appointment.update({
      where: { id: appointmentId },
      data: {
        status,
        cancellationReason:
          status === AppointmentStatus.CANCELLED
            ? cancellationReason?.trim() || null
            : null,
        cancelledAt: status === AppointmentStatus.CANCELLED ? new Date() : null,
        cancelledBy: status === AppointmentStatus.CANCELLED ? "ADMIN" : undefined,
      },
    });

    if (status === AppointmentStatus.NO_SHOW) {
      await tx.customerPenalty.upsert({
        where: {
          appointmentId_type: {
            appointmentId,
            type: CustomerPenaltyType.NO_SHOW_FEE,
          },
        },
        update: {
          status: CustomerPenaltyStatus.PENDING,
          resolvedAt: null,
          amountCents: existing.noShowFeeCents,
          reason:
            cancellationReason?.trim() ||
            "No asistio a su cita y no cancelo con anticipacion.",
        },
        create: {
          customerId: existing.customerId,
          appointmentId,
          type: CustomerPenaltyType.NO_SHOW_FEE,
          amountCents: existing.noShowFeeCents,
          status: CustomerPenaltyStatus.PENDING,
          reason:
            cancellationReason?.trim() ||
            "No asistio a su cita y no cancelo con anticipacion.",
        },
      });

      await logAdminAudit(tx, {
        actorId: options.actorId,
        action: "PENALTY_CREATED",
        entityType: "Appointment",
        entityId: appointmentId,
        metadata: {
          customerId: existing.customerId,
          amountCents: existing.noShowFeeCents,
        },
      });
    }

    await logAdminAudit(tx, {
      actorId: options.actorId,
      action:
        status === AppointmentStatus.CANCELLED
          ? "APPOINTMENT_CANCELLED_BY_ADMIN"
          : status === AppointmentStatus.NO_SHOW
            ? "APPOINTMENT_MARKED_NO_SHOW"
            : "APPOINTMENT_STATUS_UPDATED",
      entityType: "Appointment",
      entityId: appointmentId,
      metadata: {
        from: existing.status,
        to: status,
      },
    });

    const updated = await tx.appointment.findUnique({
      where: { id: appointmentId },
      include: appointmentInclude,
    });
    if (!updated) throw new BarbershopError("APPOINTMENT_NOT_FOUND");
    return updated;
  });
}

export async function createBlockedSlot(rawInput: BlockedSlotInput) {
  const input = blockedSlotSchema.parse(rawInput);
  const start = timeToMinutes(input.startTime);
  const end = timeToMinutes(input.endTime);

  if (end <= start || !isOpenBusinessDate(input.date)) {
    throw new BarbershopError("INVALID_INPUT");
  }
  if (start < OPEN_MINUTES || end > CLOSE_MINUTES) {
    throw new BarbershopError("OUTSIDE_BUSINESS_HOURS");
  }

  // Phase 8: run the conflict re-check and the create inside the same
  // serializable transaction so a concurrent customer booking cannot squeeze
  // a slot in between the check and the write.
  return prisma.$transaction(
    async (tx) => {
      const barber = await tx.barber.findUnique({
        where: { id: input.barberId },
        select: { id: true },
      });
      if (!barber) throw new BarbershopError("BARBER_NOT_FOUND");

      // Expire stale PENDING_PAYMENT rows first so they don't trigger a false
      // BLOCKED_SLOT_CONFLICT when the admin tries to block a recently
      // expired slot.
      await expireOldPendingPaymentAppointments(tx);

      const appointmentDate = dateStringToDbDate(input.date);

      // 1. Reject overlap with active appointment with a specific error code
      //    so the admin UI can show "ya existe una cita activa".
      const overlapping = await findOverlappingActiveAppointment(tx, {
        barberId: input.barberId,
        appointmentDate,
        startTime: input.startTime,
        endTime: input.endTime,
      });
      if (overlapping) {
        throw new BarbershopError(
          "BLOCKED_SLOT_CONFLICT",
          "BLOCKED_SLOT_OVERLAPS_APPOINTMENT"
        );
      }

      // 2. Reject overlap with another blocked slot.
      const existingBlock = await findOverlappingBlockedSlot(tx, {
        barberId: input.barberId,
        appointmentDate,
        startTime: input.startTime,
        endTime: input.endTime,
      });
      if (existingBlock) {
        throw new BarbershopError("SLOT_UNAVAILABLE");
      }

      return tx.blockedSlot.create({
        data: {
          barberId: input.barberId,
          blockDate: appointmentDate,
          startTime: input.startTime,
          endTime: input.endTime,
          reason: input.reason?.trim() || null,
        },
        include: { barber: true },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

export async function getBlockedSlots(filters: { date?: string; barberId?: string } = {}) {
  const where: Prisma.BlockedSlotWhereInput = {};
  if (filters.date) where.blockDate = dateStringToDbDate(filters.date);
  if (filters.barberId) where.barberId = filters.barberId;

  return prisma.blockedSlot.findMany({
    where,
    include: { barber: true },
    orderBy: [{ blockDate: "desc" }, { startTime: "asc" }],
    take: 200,
  });
}

export async function deleteBlockedSlot(id: string) {
  try {
    return await prisma.blockedSlot.delete({ where: { id } });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new BarbershopError("BLOCKED_SLOT_NOT_FOUND");
    }
    throw error;
  }
}

export async function getCustomerPenalties(filters: { status?: CustomerPenaltyStatus } = {}) {
  return prisma.customerPenalty.findMany({
    where: filters.status ? { status: filters.status } : undefined,
    include: {
      customer: true,
      appointment: {
        include: {
          service: true,
          barber: true,
        },
      },
    },
    orderBy: [
      { status: "asc" },
      { createdAt: "desc" },
    ],
    take: 200,
  });
}

export async function updateCustomerPenaltyStatus(
  id: string,
  status: CustomerPenaltyStatus,
  options: { actorId?: string | null; resolutionNote?: string | null } = {}
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const item = await tx.customerPenalty.update({
        where: { id },
        data: {
          status,
          resolvedAt:
            status === CustomerPenaltyStatus.PAID ||
            status === CustomerPenaltyStatus.WAIVED
              ? new Date()
              : null,
          resolvedByUserId:
            status === CustomerPenaltyStatus.PAID ||
            status === CustomerPenaltyStatus.WAIVED
              ? options.actorId ?? null
              : null,
          resolutionNote:
            status === CustomerPenaltyStatus.PAID ||
            status === CustomerPenaltyStatus.WAIVED
              ? options.resolutionNote?.trim() || null
              : null,
          // TODO Phase 6: add optional customer notice through an approved provider.
        },
        include: {
          customer: true,
          appointment: {
            include: {
              service: true,
              barber: true,
            },
          },
        },
      });

      await logAdminAudit(tx, {
        actorId: options.actorId,
        action:
          status === CustomerPenaltyStatus.PAID
            ? "PENALTY_MARKED_PAID"
            : status === CustomerPenaltyStatus.WAIVED
              ? "PENALTY_WAIVED"
              : "PENALTY_CREATED",
        entityType: "CustomerPenalty",
        entityId: id,
        metadata: { status, resolutionNote: options.resolutionNote ?? null },
      });

      return item;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new BarbershopError("PENALTY_NOT_FOUND");
    }
    throw error;
  }
}

export async function getDashboardStats(date = getTodayInputValue()) {
  const dbDate = dateStringToDbDate(date);
  const [today, pending, confirmed, blockedToday, appointments] = await Promise.all([
    prisma.appointment.count({ where: { appointmentDate: dbDate } }),
    prisma.appointment.count({ where: { status: AppointmentStatus.PENDING } }),
    prisma.appointment.count({ where: { status: AppointmentStatus.CONFIRMED } }),
    prisma.blockedSlot.count({ where: { blockDate: dbDate } }),
    prisma.appointment.findMany({
      where: {
        status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED] },
      },
      include: { service: { select: { priceCents: true } } },
    }),
  ]);

  return {
    today,
    pending,
    confirmed,
    blockedToday,
    estimatedRevenueCents: appointments.reduce(
      (sum, appointment) => sum + appointment.service.priceCents,
      0
    ),
  };
}

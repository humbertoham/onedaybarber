import { AppointmentStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Centralized scheduling integrity helpers (Phase 8).
 *
 * These helpers concentrate the "is this barber/date/time slot available?"
 * decision in a single place so it can be re-used by:
 *
 *  - public booking flow (`createAppointment`)
 *  - admin manual appointment creation
 *  - admin blocked-slot creation
 *  - public availability listing
 *  - tests / race-condition simulations
 *
 * Side-effect free unless the function takes a Prisma client, in which case it
 * issues read-only queries against `appointment` / `blockedSlot`. The caller
 * is responsible for wrapping the helpers in a transaction when an
 * "availability check + write" must be atomic.
 */

export type DbClient = Prisma.TransactionClient | typeof prisma;

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Statuses that occupy the chair for the purpose of conflict checks.
 *
 *  - PENDING / PENDING_PAYMENT / CONFIRMED → block the slot.
 *  - CANCELLED / NO_SHOW                   → free the slot.
 *  - COMPLETED                             → free for *future* slots; the
 *    completed appointment is in the past and physically already happened,
 *    so it cannot conflict with anything yet to come.
 *
 * COMPLETED is intentionally excluded: querying a future date will never
 * surface a COMPLETED row (its `appointmentDate` is older), and querying
 * the same day will only surface earlier slots that physically already
 * happened. Excluding COMPLETED keeps the query selective and matches the
 * existing availability UI semantics.
 */
export const BLOCKING_APPOINTMENT_STATUSES = [
  AppointmentStatus.PENDING,
  AppointmentStatus.PENDING_PAYMENT,
  AppointmentStatus.CONFIRMED,
] as const;

export type SchedulingConflictKind =
  | "OVERLAPPING_APPOINTMENT"
  | "OVERLAPPING_BLOCKED_SLOT";

export class SchedulingConflictError extends Error {
  constructor(
    public kind: SchedulingConflictKind,
    public conflictId: string,
    message: string = kind
  ) {
    super(message);
  }
}

function timeToMinutesSafe(value: string) {
  if (!TIME_RE.test(value)) {
    throw new Error("INVALID_TIME");
  }
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Open-interval overlap between two `HH:mm` ranges. Touching ranges
 * (e.g. 10:00–10:45 vs 10:45–11:30) do not overlap.
 */
export function doTimeRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return (
    timeToMinutesSafe(aStart) < timeToMinutesSafe(bEnd) &&
    timeToMinutesSafe(aEnd) > timeToMinutesSafe(bStart)
  );
}

export type DateTimeRangeInput = {
  date: string;
  startTime: string;
  endTime: string;
};

/**
 * Returns the absolute UTC instants for the start/end of an appointment,
 * useful for cross-day reasoning, audit metadata, and rejecting past slots.
 */
export function getAppointmentDateTimeRange(input: DateTimeRangeInput) {
  if (!DATE_RE.test(input.date)) {
    throw new Error("INVALID_DATE");
  }
  if (!TIME_RE.test(input.startTime) || !TIME_RE.test(input.endTime)) {
    throw new Error("INVALID_TIME");
  }

  const startDateTime = new Date(`${input.date}T${input.startTime}:00.000Z`);
  const endDateTime = new Date(`${input.date}T${input.endTime}:00.000Z`);

  if (endDateTime.getTime() <= startDateTime.getTime()) {
    throw new Error("INVALID_RANGE");
  }

  return { startDateTime, endDateTime };
}

export type SlotConflictParams = {
  barberId: string;
  /** Already converted via `dateStringToDbDate(...)`. */
  appointmentDate: Date;
  startTime: string;
  endTime: string;
  /** Optional: ignore this appointment id when re-checking (e.g. update flow). */
  ignoreAppointmentId?: string;
  /** Optional: ignore this blocked-slot id when re-checking. */
  ignoreBlockedSlotId?: string;
};

/**
 * Returns the first overlapping ACTIVE appointment for the given barber/date,
 * or `null` if none exists. Active = `BLOCKING_APPOINTMENT_STATUSES`.
 *
 * The DB query selects rows on the same `(barberId, appointmentDate)` and
 * uses string comparison on `startTime` / `endTime` (both `VARCHAR(5)` and
 * lexicographically aligned with chronological order in the `HH:mm` format).
 *
 * The composite index `(barberId, appointmentDate, startTime)` makes this
 * efficient.
 */
export async function findOverlappingActiveAppointment(
  db: DbClient,
  params: SlotConflictParams
): Promise<{ id: string; startTime: string; endTime: string } | null> {
  const overlapping = await db.appointment.findFirst({
    where: {
      barberId: params.barberId,
      appointmentDate: params.appointmentDate,
      status: { in: [...BLOCKING_APPOINTMENT_STATUSES] },
      ...(params.ignoreAppointmentId
        ? { id: { not: params.ignoreAppointmentId } }
        : {}),
      // Open-interval overlap: existing.start < requested.end
      // AND existing.end > requested.start
      AND: [
        { startTime: { lt: params.endTime } },
        { endTime: { gt: params.startTime } },
      ],
    },
    select: { id: true, startTime: true, endTime: true },
  });

  return overlapping;
}

/**
 * Returns the first overlapping blocked slot for the given barber/date,
 * or `null` if none exists.
 */
export async function findOverlappingBlockedSlot(
  db: DbClient,
  params: SlotConflictParams
): Promise<{ id: string; startTime: string; endTime: string } | null> {
  const overlapping = await db.blockedSlot.findFirst({
    where: {
      barberId: params.barberId,
      blockDate: params.appointmentDate,
      ...(params.ignoreBlockedSlotId
        ? { id: { not: params.ignoreBlockedSlotId } }
        : {}),
      AND: [
        { startTime: { lt: params.endTime } },
        { endTime: { gt: params.startTime } },
      ],
    },
    select: { id: true, startTime: true, endTime: true },
  });

  return overlapping;
}

/**
 * Re-checks both active appointments and blocked slots for the given
 * barber / date / time range, throwing `SchedulingConflictError` on the
 * first conflict found.
 *
 * Designed to be called *inside* a Prisma transaction so the read sees
 * the same snapshot as the subsequent write. Combined with the
 * Serializable isolation level used by `createAppointment`, this lets
 * the application-layer check approximate the strength of a real
 * exclusion constraint until a Postgres GiST exclusion can be deployed
 * (TODO Phase 9).
 */
export async function assertSlotIsAvailable(
  db: DbClient,
  params: SlotConflictParams
): Promise<void> {
  const appointment = await findOverlappingActiveAppointment(db, params);
  if (appointment) {
    throw new SchedulingConflictError(
      "OVERLAPPING_APPOINTMENT",
      appointment.id,
      `OVERLAPS_APPOINTMENT_${appointment.startTime}_${appointment.endTime}`
    );
  }

  const blocked = await findOverlappingBlockedSlot(db, params);
  if (blocked) {
    throw new SchedulingConflictError(
      "OVERLAPPING_BLOCKED_SLOT",
      blocked.id,
      `OVERLAPS_BLOCKED_${blocked.startTime}_${blocked.endTime}`
    );
  }
}

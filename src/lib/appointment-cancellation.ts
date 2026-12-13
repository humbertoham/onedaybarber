import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { appointmentInclude, BarbershopError, canReschedule, getAvailableSlots, mapSchedulingError, moveAppointment } from "@/lib/barbershop";
import { generateCancellationToken, getSelfCancellationDeadline, hashCancellationToken } from "@/lib/appointment-tokens";
import { instant, dateKey } from "@/lib/scheduling";

export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

async function findToken(token: string, db: Pick<Prisma.TransactionClient, "appointmentCancellationToken"> = prisma) {
  if (!tokenSchema.safeParse(token).success) return null;
  return db.appointmentCancellationToken.findUnique({
    where: { tokenHash: hashCancellationToken(token) },
    include: { appointment: { include: appointmentInclude } },
  });
}

function deadline(row: { cancellationDeadlineAt: Date | null; appointmentDate: Date; startTime: string }) {
  return row.cancellationDeadlineAt ?? getSelfCancellationDeadline(row.appointmentDate, row.startTime);
}

function invalidLink() {
  return new BarbershopError("INVALID_LINK", "El enlace de la reservación no es válido o ya venció.", 404);
}

export async function getManagedAppointment(token: string) {
  const record = await findToken(token);
  if (!record || record.expiresAt <= new Date() || (record.usedAt && record.appointment.status !== "CANCELLED")) return null;
  return { row: record.appointment, deadline: deadline(record.appointment) };
}

export function canCancel(row: { status: string; paymentStatus: string; cancellationDeadlineAt: Date | null; appointmentDate: Date; startTime: string }, now = new Date()) {
  return ["CONFIRMED", "PENDING", "PENDING_PAYMENT"].includes(row.status) &&
    row.paymentStatus !== "PAID" && deadline(row) > now;
}

export async function createManagementLink(id: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Appointment" WHERE id = ${id} FOR SHARE`;
    const row = await tx.appointment.findUnique({ where: { id } });
    if (!row || row.status !== "CONFIRMED") throw invalidLink();
    const expiresAt = row.startAt ?? instant(dateKey(row.appointmentDate), row.startTime);
    if (expiresAt <= new Date()) throw invalidLink();
    const token = generateCancellationToken();
    await tx.appointmentCancellationToken.create({
      data: { appointmentId: id, expiresAt, tokenHash: hashCancellationToken(token) },
    });
    return "/cancelar/" + token;
  });
}

export async function cancelAppointment(token: string) {
  return prisma.$transaction(async (tx) => {
    const record = await findToken(token, tx);
    const now = new Date();
    if (!record || record.expiresAt <= now) throw invalidLink();
    const row = record.appointment;
    if (row.status === "CANCELLED") return;
    if (record.usedAt || !canCancel(row, now)) {
      throw new BarbershopError("CANCELLATION_UNAVAILABLE", "La cita ya no se puede cancelar en línea. Comunícate con la barbería.");
    }
    const updated = await tx.appointment.updateMany({
      where: {
        id: row.id, updatedAt: row.updatedAt, paymentStatus: row.paymentStatus, status: row.status,
        appointmentDate: row.appointmentDate, startTime: row.startTime, barberId: row.barberId,
      },
      data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "CUSTOMER" },
    });
    if (!updated.count) throw new BarbershopError("STALE_APPOINTMENT", "La cita cambió. Actualiza la página.");
    await tx.appointmentCancellationToken.updateMany({
      where: { appointmentId: row.id, usedAt: null }, data: { usedAt: now },
    });
  });
}

async function eligibleChange(token: string, db?: Prisma.TransactionClient) {
  const record = await findToken(token, db);
  if (!record || record.usedAt || record.expiresAt <= new Date()) throw invalidLink();
  if (!canReschedule(record.appointment)) {
    throw new BarbershopError("CHANGE_UNAVAILABLE", "La cita ya no se puede reprogramar en línea.");
  }
  return record.appointment;
}

export async function getGuestAppointmentSlots(token: string, date: string) {
  const row = await eligibleChange(token);
  const slots = await getAvailableSlots({ barberId: row.barberId, serviceId: row.serviceId, date, ignoreId: row.id });
  return slots.filter(({ value }) => date !== dateKey(row.appointmentDate) || value !== row.startTime);
}

export async function rescheduleGuestAppointment(token: string, date: string, time: string) {
  try {
    await prisma.$transaction(async (tx) => {
      const row = await eligibleChange(token, tx);
      if (date === dateKey(row.appointmentDate) && time === row.startTime) return;
      await moveAppointment(tx, row, { barberId: row.barberId, date, time }, true);
    }, { maxWait: 8_000, timeout: 12_000 });
  } catch (error) {
    mapSchedulingError(error);
  }
}

function escapeIcs(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([;,])/g, "\\$1");
}

function icsDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function foldIcs(line: string) {
  const encoder = new TextEncoder();
  let result = "";
  let bytes = 0;
  for (const character of line) {
    const length = encoder.encode(character).length;
    if (bytes + length > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += character;
    bytes += length;
  }
  return result;
}

export async function appointmentCalendar(token: string, name: string, address: string) {
  const managed = await getManagedAppointment(token);
  if (!managed || !["CONFIRMED", "PENDING"].includes(managed.row.status)) throw invalidLink();
  const { row } = managed;
  const date = dateKey(row.appointmentDate);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//One Day Barberia//Reservaciones//ES",
    "BEGIN:VEVENT", "UID:" + row.id + "@onedaybarberia.mx", "DTSTAMP:" + icsDate(row.updatedAt),
    "DTSTART:" + icsDate(row.startAt ?? instant(date, row.startTime)),
    "DTEND:" + icsDate(row.endAt ?? instant(date, row.endTime)),
    "SUMMARY:" + escapeIcs(row.service.name + " · " + name),
    "LOCATION:" + escapeIcs(address), "END:VEVENT", "END:VCALENDAR", "",
  ].map(foldIcs).join("\r\n");
}

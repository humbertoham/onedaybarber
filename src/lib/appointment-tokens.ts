import { createHash, randomBytes } from "node:crypto";
import { zonedTimeToUtc } from "date-fns-tz";
import { BUSINESS_TIME_ZONE } from "@/lib/constants";

export const SELF_CANCELLATION_MIN_HOURS_BEFORE = 3;
const CANCELLATION_TOKEN_BYTES = 32;

export function generateCancellationToken() {
  return randomBytes(CANCELLATION_TOKEN_BYTES).toString("base64url");
}

export function hashCancellationToken(token: string) {
  return createHash("sha256").update(token.trim()).digest("hex");
}

export function getAppointmentStartDate(
  appointmentDate: Date | string,
  startTime: string
) {
  const date =
    appointmentDate instanceof Date
      ? appointmentDate.toISOString().slice(0, 10)
      : appointmentDate.slice(0, 10);
  return zonedTimeToUtc(`${date} ${startTime}:00`, BUSINESS_TIME_ZONE);
}

export function getSelfCancellationDeadline(
  appointmentDate: Date | string,
  startTime: string
) {
  return new Date(
    getAppointmentStartDate(appointmentDate, startTime).getTime() -
      SELF_CANCELLATION_MIN_HOURS_BEFORE * 60 * 60_000
  );
}

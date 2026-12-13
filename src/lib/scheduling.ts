import { z } from "zod";
import { BUSINESS_TIME_ZONE } from "@/lib/constants";
import { getTodayInputValue } from "@/lib/utils";
import { zonedTimeToUtc } from "date-fns-tz";

export const HOUR = 60;
export const OCCUPIED = ["PENDING", "CONFIRMED", "COMPLETED"] as const;
export const UNRESOLVED = ["PENDING", "CONFIRMED"] as const;

export const dateSchema = z.iso.date().refine((date) => date >= "1900-01-01" && date <= "9998-12-31");
export const idSchema = z.string().min(1).max(100);
export const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const endClock = z.union([clock, z.literal("24:00")]);
export const hourSchema = z.string().regex(/^([01]\d|2[0-3]):00$/);
export const intervalSchema = z.object({ start: clock, end: endClock }).refine(
  ({ start, end }) => start < end,
  { message: "La hora final debe ser posterior a la inicial." },
);
export const hoursSchema = z.array(intervalSchema).max(12).refine(disjoint);
export const weekSchema = z.array(z.object({
  day: z.number().int().min(0).max(6), start: clock, end: endClock,
})).max(84).refine((week) => Array.from({ length: 7 }, (_, day) =>
  disjoint(week.filter((entry) => entry.day === day)),
).every(Boolean));

export type Interval = z.infer<typeof intervalSchema>;
export type WeeklyHours = z.infer<typeof weekSchema>;
export const ALL_HOURS = Array.from({ length: 24 }, (_, hour) => ({
  start: toTime(hour * HOUR), end: toTime((hour + 1) * HOUR),
}));
export const DEFAULT_WEEK: WeeklyHours = [1, 2, 3, 4, 5, 6].map((day) => ({
  day, start: "11:00", end: "20:00",
}));

export function dbDate(date: string) {
  return new Date(date + "T00:00:00Z");
}

export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number) {
  const result = dbDate(date);
  result.setUTCDate(result.getUTCDate() + days);
  return dateKey(result);
}

export function shiftMonth(month: string, months: number) {
  const day = dbDate(month + "-01");
  day.setUTCMonth(day.getUTCMonth() + months);
  return dateKey(day).slice(0, 7);
}

export function startOfWeek(date: string) {
  return addDays(date, -((dbDate(date).getUTCDay() + 6) % 7));
}

export function bookingWindow(bookingDays: number, now = new Date()) {
  const today = getTodayInputValue(now);
  return { today, lastDate: addDays(today, bookingDays) };
}

export function instant(date: string, time: string) {
  if (time === "24:00") return instant(addDays(date, 1), "00:00");
  return zonedTimeToUtc(date + "T" + time + ":00", BUSINESS_TIME_ZONE);
}

export function toTime(minutes: number) {
  return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
}

export function overlaps(a: Interval, b: Interval) {
  return a.start < b.end && b.start < a.end;
}

function disjoint(hours: Interval[]) {
  return hours.every((range, i) => range.start < range.end &&
    hours.slice(i + 1).every((other) => !overlaps(range, other)));
}

function covers(hours: Interval[], range: Interval) {
  let end = range.start;
  for (const segment of [...hours].sort((a, b) => a.start.localeCompare(b.start))) {
    if (segment.start <= end && segment.end > end) end = segment.end;
    if (end >= range.end) return true;
  }
  return false;
}

export function withinHours(date: string, range: Interval, business: WeeklyHours, barber: WeeklyHours | null, exception?: Interval[]) {
  const day = dbDate(date).getUTCDay();
  const businessDay = business.filter((entry) => entry.day === day);
  const barberDay = exception ?? (barber ?? business).filter((entry) => entry.day === day);
  return covers(businessDay, range) && covers(barberDay, range);
}

export type SlotState = "available" | "blocked" | "unavailable" | "occupied";

export function slotState(input: {
  date: string;
  range: Interval;
  business: WeeklyHours;
  barber: WeeklyHours | null;
  exception?: Interval[];
  blocks: Interval[];
  reservations: Interval[];
  active: boolean;
  bookingDays: number;
  now: Date;
}): SlotState {
  const { date, range, business, barber, exception, blocks, reservations, active, bookingDays, now } = input;
  if (reservations.some((reservation) => overlaps(reservation, range))) return "occupied";
  if (blocks.some((block) => overlaps(block, range))) return "blocked";
  if (!active || !withinHours(date, range, business, barber, exception)) return "unavailable";
  const today = getTodayInputValue(now);
  if (date < today || date > addDays(today, bookingDays)) return "unavailable";
  const start = instant(date, range.start);
  const end = instant(date, range.end);
  return start > now && end.getTime() - start.getTime() === HOUR * 60_000 ? "available" : "unavailable";
}

export function storedRange(row: { startTime: string; endTime: string }): Interval {
  const result = intervalSchema.safeParse({ start: row.startTime, end: row.endTime });
  return result.success ? result.data : { start: "00:00", end: "24:00" };
}

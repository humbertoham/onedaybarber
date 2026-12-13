import { BUSINESS_TIME_ZONE } from "@/lib/constants";

type CnRecord = Record<string, boolean | null | undefined>;
type CnValue = string | number | CnRecord | CnValue[] | false | null | undefined;

export function cn(...values: CnValue[]) {
  return values
    .flatMap((value) => {
      if (!value) return [];
      if (Array.isArray(value)) return value;
      if (typeof value === "object") {
        return Object.entries(value)
          .filter(([, active]) => Boolean(active))
          .map(([key]) => key);
      }
      return [value];
    })
    .filter(Boolean)
    .join(" ");
}

export function formatMXNFromCents(cents: number) {
  return (cents / 100).toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function formatDuration(minutes: number) {
  return `${minutes} min`;
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

export function getTodayInputValue(
  now = new Date(),
  timeZone = BUSINESS_TIME_ZONE
) {
  let formatter = dateFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    dateFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(now);
  const byType = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${byType.year}-${byType.month}-${byType.day}`;
}

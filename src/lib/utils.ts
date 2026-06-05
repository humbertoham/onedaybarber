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
    maximumFractionDigits: 0,
  });
}

export function formatDuration(minutes: number) {
  return `${minutes} min`;
}

export function getTodayInputValue(
  now = new Date(),
  timeZone = BUSINESS_TIME_ZONE
) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const byType = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${byType.year}-${byType.month}-${byType.day}`;
}

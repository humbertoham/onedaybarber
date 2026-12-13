import { BUSINESS_TIME_ZONE } from "@/lib/constants";

export const statusLabels = {
  PENDING: "Pendiente", PENDING_PAYMENT: "Pendiente de pago", CONFIRMED: "Confirmada",
  CANCELLED: "Cancelada", COMPLETED: "Completada", NO_SHOW: "No asistió",
};

export const paymentLabels = {
  UNPAID: "Sin pagar", PAID: "Pagada", PENDING: "Pendiente", FAILED: "Fallido",
  REFUNDED: "Reembolsado", EXPIRED: "Vencido",
};

const dates = new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });
const dateTimes = new Intl.DateTimeFormat("es-MX", { timeZone: BUSINESS_TIME_ZONE, dateStyle: "medium", timeStyle: "short" });

export function dateLabel(date: string) {
  return dates.format(new Date(date + "T00:00:00Z"));
}

export function dateTimeLabel(date: Date) {
  return dateTimes.format(date);
}

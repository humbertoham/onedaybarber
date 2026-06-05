import type { Appointment, CustomerPenalty } from "@/lib/types";

type CustomerContact = {
  fullName: string;
  phone?: string | null;
};

type AppointmentMessageOptions = {
  cancelLink?: string;
  siteUrl?: string;
  bookingLink?: string;
  paymentLink?: string;
};

function dateLabel(value: string) {
  const date = value.slice(0, 10);
  return date.split("-").reverse().join("/");
}

function moneyLabel(cents?: number) {
  return cents ? `$${Math.round(cents / 100)} MXN` : "$100 MXN";
}

export function normalizeMexicanPhoneForWhatsApp(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("52") && digits.length >= 12) return digits;
  if (digits.length === 10) return `52${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `52${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string) {
  const normalized = normalizeMexicanPhoneForWhatsApp(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function buildAppointmentConfirmationMessage(
  appointment: Appointment,
  options: AppointmentMessageOptions = {}
) {
  const cancelText = options.cancelLink
    ? ` Si necesitas cancelar, hazlo con anticipacion aqui: ${options.cancelLink}.`
    : "";

  return `Hola, ${appointment.customer.fullName}. Tu cita en ONE DAY Barbería quedo registrada para el ${dateLabel(appointment.appointmentDate)} a las ${appointment.startTime}. Servicio: ${appointment.service.name}. Barbero: ${appointment.barber.name}.${cancelText} Gracias por confiar en ONE DAY.`;
}

export function buildAppointmentReminderMessage(
  appointment: Appointment,
  options: AppointmentMessageOptions = {}
) {
  const cancelText = options.cancelLink
    ? ` Si necesitas cancelar con anticipacion, usa este enlace: ${options.cancelLink}.`
    : " Si necesitas hacer algun cambio, escribenos por este medio.";

  return `Hola, ${appointment.customer.fullName}. Te recordamos tu cita en ONE DAY Barbería para el ${dateLabel(appointment.appointmentDate)} a las ${appointment.startTime}. Te esperamos.${cancelText}`;
}

export function buildCancellationLinkMessage(appointment: Appointment, cancelLink: string) {
  return `Hola, ${appointment.customer.fullName}. Te compartimos tu enlace seguro para cancelar tu cita en ONE DAY Barbería si lo necesitas con anticipacion: ${cancelLink}. Si tu cita esta muy proxima, escribenos por este medio para revisarlo.`;
}

export function buildAppointmentCancelledMessage(
  appointment: Appointment,
  options: AppointmentMessageOptions = {}
) {
  const bookingText = options.bookingLink
    ? ` Si deseas reagendar, puedes hacerlo aqui: ${options.bookingLink}.`
    : "";

  return `Hola, ${appointment.customer.fullName}. Tu cita en ONE DAY Barbería fue cancelada.${bookingText} Gracias por avisarnos.`;
}

export function buildAppointmentCancellationMessage(
  appointment: Appointment,
  options: AppointmentMessageOptions = {}
) {
  return buildAppointmentCancelledMessage(appointment, options);
}

export function buildNoShowMessage(
  appointment: Appointment,
  penalty?: Pick<CustomerPenalty, "amountCents">
) {
  return `Hola, ${appointment.customer.fullName}. Notamos que no asististe a tu cita en ONE DAY Barbería del ${dateLabel(appointment.appointmentDate)} a las ${appointment.startTime}. Para cuidar el tiempo de nuestros barberos y clientes, puede aplicar una cuota de ${moneyLabel(penalty?.amountCents)} o un bloqueo temporal para nuevas reservas. Escribenos para resolverlo.`;
}

export function buildNoShowPenaltyMessage(
  customer: CustomerContact,
  penalty?: Pick<CustomerPenalty, "amountCents">
) {
  return `Hola, ${customer.fullName}. Notamos que no asististe a tu cita en ONE DAY Barbería. Para cuidar el tiempo de nuestros barberos y clientes, puede aplicar una cuota de ${moneyLabel(penalty?.amountCents)} o un bloqueo temporal para nuevas reservas. Escribenos para resolverlo.`;
}

export function buildPendingPenaltyMessage(
  customer: CustomerContact,
  penalty?: Pick<CustomerPenalty, "amountCents" | "reason">
) {
  const reason = penalty?.reason ? ` Motivo: ${penalty.reason}.` : "";
  return `Hola, ${customer.fullName}. Tienes una situacion pendiente con ONE DAY Barbería relacionada con una cita anterior.${reason} Para poder reservar de nuevo, necesitamos aclarar la cuota o bloqueo pendiente de ${moneyLabel(penalty?.amountCents)}. Escribenos y lo resolvemos con gusto.`;
}

export function buildPaymentPendingMessage(
  appointment: Appointment,
  options: AppointmentMessageOptions = {}
) {
  const paymentText = options.paymentLink
    ? ` Puedes completar tu pago aqui: ${options.paymentLink}.`
    : " Puedes completar tu pago o comunicarte con nosotros para confirmar tu horario.";

  return `Hola, ${appointment.customer.fullName}. Tu cita en ONE DAY Barbería para el ${dateLabel(appointment.appointmentDate)} a las ${appointment.startTime} esta pendiente de pago.${paymentText}`;
}

export function buildPaymentConfirmedMessage(appointment: Appointment) {
  return `Hola, ${appointment.customer.fullName}. Tu pago fue confirmado y tu cita en ONE DAY Barbería quedo registrada para el ${dateLabel(appointment.appointmentDate)} a las ${appointment.startTime}. Servicio: ${appointment.service.name}. Te esperamos.`;
}

export function buildRebookingMessage(
  customer: CustomerContact,
  options: AppointmentMessageOptions = {}
) {
  const bookingText = options.bookingLink ? ` Puedes reservar aqui: ${options.bookingLink}.` : "";
  return `Hola, ${customer.fullName}. Cuando quieras agendar tu proxima visita en ONE DAY Barbería, estamos listos para atenderte.${bookingText}`;
}

export function buildGeneralContactMessage(customer: CustomerContact) {
  return `Hola, ${customer.fullName}. Te escribimos de ONE DAY Barbería para dar seguimiento a tu cita. Quedamos atentos por este medio.`;
}

import { describe, expect, it } from "vitest";
import type { Appointment } from "./types";
import {
  buildAppointmentConfirmationMessage,
  buildAppointmentReminderMessage,
  buildCancellationLinkMessage,
  buildGeneralContactMessage,
  buildNoShowMessage,
  buildPaymentConfirmedMessage,
  buildPaymentPendingMessage,
  buildPendingPenaltyMessage,
  buildRebookingMessage,
  buildWhatsAppUrl,
  normalizeMexicanPhoneForWhatsApp,
} from "./whatsapp";

const appointment = {
  id: "appointment_1",
  appointmentDate: "2026-05-09",
  startTime: "15:30",
  endTime: "16:15",
  status: "PENDING",
  paymentMethod: "CASH",
  paymentStatus: "UNPAID",
  noShowFeeCents: 10000,
  customer: { id: "customer_1", fullName: "Cliente Uno", phone: "6141234567" },
  barber: {
    id: "barber_1",
    name: "Barbero Uno",
    specialties: [],
    isActive: true,
  },
  service: {
    id: "service_1",
    name: "Corte clasico",
    durationMinutes: 45,
    priceCents: 25000,
    isActive: true,
  },
} as Appointment;

describe("WhatsApp helpers", () => {
  it("normalizes Mexican phone numbers for wa.me links", () => {
    expect(normalizeMexicanPhoneForWhatsApp("(614) 123 4567")).toBe("526141234567");
    expect(normalizeMexicanPhoneForWhatsApp("+52 614 123 4567")).toBe("526141234567");
  });

  it("builds encoded WhatsApp URLs", () => {
    const url = buildWhatsAppUrl("6141234567", "Hola ONE DAY");
    expect(url).toBe("https://wa.me/526141234567?text=Hola%20ONE%20DAY");
  });

  it("builds appointment messages with cancellation links", () => {
    const cancelLink = "https://oneday.example/cancelar/token";

    expect(
      buildAppointmentConfirmationMessage(appointment, { cancelLink })
    ).toContain(cancelLink);
    expect(buildAppointmentReminderMessage(appointment, { cancelLink })).toContain(cancelLink);
    expect(buildCancellationLinkMessage(appointment, cancelLink)).toContain(cancelLink);
  });

  it("builds operational payment, no-show, rebooking, and contact messages", () => {
    expect(buildPaymentPendingMessage(appointment)).toContain("pendiente de pago");
    expect(buildPaymentConfirmedMessage(appointment)).toContain("pago fue confirmado");
    expect(buildNoShowMessage(appointment, { amountCents: 10000 })).toContain("$100 MXN");
    expect(
      buildPendingPenaltyMessage(appointment.customer, {
        amountCents: 10000,
        reason: "No-show",
      })
    ).toContain("No-show");
    expect(buildRebookingMessage(appointment.customer, { bookingLink: "/reservar" })).toContain(
      "/reservar"
    );
    expect(buildGeneralContactMessage(appointment.customer)).toContain("ONE DAY");
  });
});

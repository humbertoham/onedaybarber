import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

vi.mock("mercadopago", () => ({
  MercadoPagoConfig: vi.fn(),
  Preference: vi.fn(),
}));

import {
  buildAppointmentPreferenceBody,
  mapMercadoPagoAppointmentStatus,
} from "./appointment-payments";

describe("appointment Mercado Pago helpers", () => {
  it("maps Mercado Pago payment statuses to appointment payment statuses", () => {
    expect(mapMercadoPagoAppointmentStatus("approved")).toBe("PAID");
    expect(mapMercadoPagoAppointmentStatus("pending")).toBe("PENDING");
    expect(mapMercadoPagoAppointmentStatus("rejected")).toBe("FAILED");
    expect(mapMercadoPagoAppointmentStatus("expired")).toBe("EXPIRED");
    expect(mapMercadoPagoAppointmentStatus("refunded")).toBe("REFUNDED");
  });

  it("builds a preference payload with appointment metadata and safe callbacks", () => {
    const appointment = {
      id: "appointment_1",
      appointmentDate: new Date("2026-05-09T00:00:00.000Z"),
      startTime: "10:00",
      endTime: "10:45",
      customer: {
        fullName: "Cliente Uno",
        phone: "5512345678",
        email: "cliente@example.test",
      },
      service: {
        id: "service_1",
        name: "Corte clásico",
        priceCents: 25000,
      },
      barber: {
        id: "barber_1",
      },
    } as any;
    const payment = {
      id: "payment_1",
      providerExternalReference: "appointment|appointment_1|payment_1",
    } as any;

    const body = buildAppointmentPreferenceBody({
      appointment,
      payment,
      baseUrl: "https://oneday.example",
    });

    expect(body.items[0]).toEqual(
      expect.objectContaining({
        id: "service_1",
        quantity: 1,
        unit_price: 250,
        currency_id: "MXN",
      })
    );
    expect(body.external_reference).toBe("appointment|appointment_1|payment_1");
    expect(body.metadata).toEqual(
      expect.objectContaining({
        flow: "barbershop_appointment",
        appointmentId: "appointment_1",
        appointmentPaymentId: "payment_1",
      })
    );
    expect(body.back_urls.success).toBe(
      "https://oneday.example/reservar/exito?cita=appointment_1"
    );
    expect(body.notification_url).toBe(
      "https://oneday.example/api/webhooks/mercadopago"
    );
  });
});

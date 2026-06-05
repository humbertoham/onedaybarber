import {
  AppointmentPaymentMethod,
  AppointmentPaymentStatus,
  AppointmentStatus,
  CustomerPenaltyStatus,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

import {
  getMonthRangeForDate,
  getAnalyticsSummaryFromRows,
  getBarberPerformanceFromRows,
  getNoShowPenaltyStatsFromRows,
  getTopServicesFromRows,
  analyticsAppointmentsToCsv,
  resolveAnalyticsDateRange,
  shouldCountEstimatedRevenue,
  shouldCountCompletedRevenue,
  shouldCountConfirmedPaidRevenue,
  sumEstimatedRevenueCents,
  topCounts,
} from "./admin-analytics";

describe("admin analytics helpers", () => {
  it("builds month ranges from a date string", () => {
    expect(getMonthRangeForDate("2026-05-08")).toEqual({
      start: "2026-05-01",
      end: "2026-05-31",
    });
    expect(
      resolveAnalyticsDateRange("week", {
        today: new Date("2026-05-06T12:00:00.000Z"),
      })
    ).toEqual({
      start: "2026-05-04",
      end: "2026-05-10",
    });
  });

  it("separates estimated, completed, and confirmed-paid revenue", () => {
    const cashConfirmed = {
      status: AppointmentStatus.CONFIRMED,
      paymentMethod: AppointmentPaymentMethod.CASH,
      paymentStatus: AppointmentPaymentStatus.UNPAID,
      service: { priceCents: 25000 },
    };
    const onlinePaid = {
      status: AppointmentStatus.COMPLETED,
      paymentMethod: AppointmentPaymentMethod.MERCADO_PAGO,
      paymentStatus: AppointmentPaymentStatus.PAID,
      service: { priceCents: 35000 },
    };
    const onlinePending = {
      status: AppointmentStatus.CONFIRMED,
      paymentMethod: AppointmentPaymentMethod.MERCADO_PAGO,
      paymentStatus: AppointmentPaymentStatus.PENDING,
      service: { priceCents: 35000 },
    };

    expect(shouldCountEstimatedRevenue(cashConfirmed)).toBe(true);
    expect(shouldCountEstimatedRevenue(onlinePaid)).toBe(true);
    expect(shouldCountEstimatedRevenue(onlinePending)).toBe(false);
    expect(shouldCountCompletedRevenue(cashConfirmed)).toBe(false);
    expect(shouldCountCompletedRevenue(onlinePaid)).toBe(true);
    expect(shouldCountConfirmedPaidRevenue(cashConfirmed)).toBe(false);
    expect(shouldCountConfirmedPaidRevenue(onlinePaid)).toBe(true);
    expect(sumEstimatedRevenueCents([cashConfirmed, onlinePaid, onlinePending])).toBe(60000);
  });

  it("returns top counts sorted by frequency and name", () => {
    expect(
      topCounts([
        { id: "fade", name: "Fade" },
        { id: "barba", name: "Barba" },
        { id: "fade", name: "Fade" },
        { id: "corte", name: "Corte" },
      ])
    ).toEqual([
      { id: "fade", name: "Fade", count: 2 },
      { id: "barba", name: "Barba", count: 1 },
      { id: "corte", name: "Corte", count: 1 },
    ]);
  });

  it("aggregates summary, top services, barber performance, and penalties", () => {
    const rows = [
      appointment({
        id: "a1",
        status: AppointmentStatus.COMPLETED,
        paymentMethod: AppointmentPaymentMethod.CASH,
        paymentStatus: AppointmentPaymentStatus.UNPAID,
        service: { id: "fade", name: "Fade", priceCents: 25000 },
        barber: { id: "barber_1", name: "Tony" },
        customer: { id: "customer_1", fullName: "Cliente Uno" },
      }),
      appointment({
        id: "a2",
        status: AppointmentStatus.CONFIRMED,
        paymentMethod: AppointmentPaymentMethod.MERCADO_PAGO,
        paymentStatus: AppointmentPaymentStatus.PAID,
        service: { id: "fade", name: "Fade", priceCents: 25000 },
        barber: { id: "barber_1", name: "Tony" },
        customer: { id: "customer_1", fullName: "Cliente Uno" },
      }),
      appointment({
        id: "a3",
        status: AppointmentStatus.NO_SHOW,
        paymentMethod: AppointmentPaymentMethod.CASH,
        paymentStatus: AppointmentPaymentStatus.UNPAID,
        service: { id: "barba", name: "Barba", priceCents: 15000 },
        barber: { id: "barber_2", name: "Luis" },
        customer: { id: "customer_2", fullName: "Cliente Dos" },
        penalties: [{ id: "penalty_1", status: CustomerPenaltyStatus.PENDING, amountCents: 10000 }],
      }),
    ] as any;

    const customerCounts = new Map([
      ["customer_1", 2],
      ["customer_2", 1],
    ]);
    expect(getAnalyticsSummaryFromRows(rows, customerCounts)).toMatchObject({
      total: 3,
      completed: 1,
      confirmed: 1,
      noShows: 1,
      estimatedRevenueCents: 50000,
      confirmedPaidRevenueCents: 50000,
      pendingPenalties: 1,
      recurrentCustomers: 1,
    });
    expect(getTopServicesFromRows(rows)[0]).toMatchObject({
      serviceId: "fade",
      appointmentCount: 2,
      estimatedRevenueCents: 50000,
    });
    expect(getBarberPerformanceFromRows(rows)[0]).toMatchObject({
      barberId: "barber_1",
      appointmentCount: 2,
      completed: 1,
    });
    expect(getNoShowPenaltyStatsFromRows(rows)).toMatchObject({
      noShowCount: 1,
      pendingPenaltyCount: 1,
      pendingAmountCents: 10000,
    });
  });

  it("exports appointment analytics without sensitive fields", () => {
    const csv = analyticsAppointmentsToCsv([
      appointment({
        id: "a1",
        status: AppointmentStatus.COMPLETED,
        paymentMethod: AppointmentPaymentMethod.CASH,
        paymentStatus: AppointmentPaymentStatus.UNPAID,
        service: { id: "fade", name: "Fade", priceCents: 25000 },
        barber: { id: "barber_1", name: "Tony" },
        customer: { id: "customer_1", fullName: "Cliente Uno" },
      }),
    ] as any);

    expect(csv).toContain("appointment_status");
    expect(csv).toContain("Cliente Uno");
    expect(csv).not.toContain("passwordHash");
    expect(csv).not.toContain("token");
  });
});

function appointment(overrides: {
  id: string;
  status: AppointmentStatus;
  paymentMethod: AppointmentPaymentMethod;
  paymentStatus: AppointmentPaymentStatus;
  service: { id: string; name: string; priceCents: number };
  barber: { id: string; name: string };
  customer: { id: string; fullName: string };
  penalties?: Array<{ id: string; status: CustomerPenaltyStatus; amountCents: number }>;
}) {
  return {
    id: overrides.id,
    customerId: overrides.customer.id,
    barberId: overrides.barber.id,
    serviceId: overrides.service.id,
    appointmentDate: new Date("2026-05-04T00:00:00.000Z"),
    startTime: "10:00",
    endTime: "10:45",
    status: overrides.status,
    paymentMethod: overrides.paymentMethod,
    paymentStatus: overrides.paymentStatus,
    service: {
      id: overrides.service.id,
      name: overrides.service.name,
      durationMinutes: 45,
      priceCents: overrides.service.priceCents,
    },
    barber: overrides.barber,
    customer: {
      id: overrides.customer.id,
      fullName: overrides.customer.fullName,
      phone: "6141234567",
      email: "cliente@example.test",
      createdAt: new Date("2026-05-01T00:00:00.000Z"),
    },
    penalties: overrides.penalties ?? [],
  };
}

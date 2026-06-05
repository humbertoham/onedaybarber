import { afterEach, describe, expect, it, vi } from "vitest";
import { hashCancellationToken } from "./appointment-tokens";

const mocks = vi.hoisted(() => ({
  prisma: {
    appointmentCancellationToken: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mocks.prisma,
}));

import {
  cancelAppointmentByToken,
  getCancellationPreview,
} from "./appointment-cancellation";

function tokenRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: "token_1",
    appointmentId: "appointment_1",
    tokenHash: hashCancellationToken("valid_token"),
    usedAt: null,
    expiresAt: new Date("2099-05-09T15:30:00.000Z"),
    appointment: {
      id: "appointment_1",
      appointmentDate: new Date("2099-05-09T00:00:00.000Z"),
      startTime: "15:30",
      endTime: "16:15",
      status: "CONFIRMED",
      paymentMethod: "CASH",
      paymentStatus: "UNPAID",
      cancellationDeadlineAt: new Date("2099-05-09T12:30:00.000Z"),
      customer: { fullName: "Cliente Uno", phone: "6141234567" },
      barber: { name: "Barbero Uno" },
      service: { name: "Corte clásico" },
      payments: [],
      ...overrides,
    },
  };
}

describe("customer appointment cancellation", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("blocks invalid cancellation tokens", async () => {
    mocks.prisma.appointmentCancellationToken.findUnique.mockResolvedValue(null);

    await expect(getCancellationPreview("missing")).resolves.toEqual({
      ok: false,
      code: "INVALID_CANCELLATION_TOKEN",
    });
  });

  it("blocks late self-cancellations", async () => {
    mocks.prisma.appointmentCancellationToken.findUnique.mockResolvedValue(
      tokenRecord({
        cancellationDeadlineAt: new Date("2020-01-01T12:00:00.000Z"),
      })
    );

    await expect(getCancellationPreview("valid_token")).resolves.toMatchObject({
      ok: false,
      code: "CANCELLATION_DEADLINE_PASSED",
    });
  });

  it("cancels eligible appointments and releases the token", async () => {
    const tx = {
      appointmentCancellationToken: {
        findUnique: vi.fn().mockResolvedValue(tokenRecord()),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      appointment: {
        update: vi.fn().mockResolvedValue({ id: "appointment_1" }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: "appointment_1",
          status: "CANCELLED",
        }),
      },
      appointmentPayment: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(cancelAppointmentByToken("valid_token", "No puedo asistir")).resolves.toEqual({
      id: "appointment_1",
      status: "CANCELLED",
    });
    expect(tx.appointment.update).toHaveBeenCalledWith({
      where: { id: "appointment_1" },
      data: expect.objectContaining({
        status: "CANCELLED",
        cancelledBy: "CUSTOMER",
        cancellationReason: "No puedo asistir",
      }),
    });
    expect(tx.appointmentCancellationToken.updateMany).toHaveBeenCalledWith({
      where: {
        appointmentId: "appointment_1",
        usedAt: null,
      },
      data: { usedAt: expect.any(Date) },
    });
  });
});

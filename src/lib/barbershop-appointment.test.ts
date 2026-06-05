import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    appointment: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    appointmentPayment: {
      updateMany: vi.fn(),
    },
    adminAuditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mocks.prisma,
}));

import {
  createAppointment,
  createBlockedSlot,
  expireOldPendingPaymentAppointments,
  isAppointmentInPast,
  updateAppointmentStatus,
} from "./barbershop";

describe("barbershop appointment policy", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("creates a pending no-show penalty when admin marks an appointment no-show", async () => {
    mocks.prisma.appointment.findUnique.mockResolvedValue({
      id: "appointment_1",
      customerId: "customer_1",
      noShowFeeCents: 10000,
      status: "PENDING",
    });

    const tx = {
      appointment: {
        update: vi.fn().mockResolvedValue({ id: "appointment_1" }),
        findUnique: vi.fn().mockResolvedValue({ id: "appointment_1", status: "NO_SHOW" }),
      },
      customerPenalty: {
        upsert: vi.fn().mockResolvedValue({ id: "penalty_1" }),
      },
      adminAuditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit_1" }),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(updateAppointmentStatus("appointment_1", "NO_SHOW" as any)).resolves.toEqual({
      id: "appointment_1",
      status: "NO_SHOW",
    });
    expect(tx.customerPenalty.upsert).toHaveBeenCalledWith({
      where: {
        appointmentId_type: {
          appointmentId: "appointment_1",
          type: "NO_SHOW_FEE",
        },
      },
      update: expect.objectContaining({
        status: "PENDING",
        amountCents: 10000,
      }),
      create: expect.objectContaining({
        customerId: "customer_1",
        appointmentId: "appointment_1",
        type: "NO_SHOW_FEE",
        amountCents: 10000,
        status: "PENDING",
      }),
    });
    expect(tx.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "PENALTY_CREATED",
          entityId: "appointment_1",
        }),
      })
    );
  });

  it("rejects invalid appointment status transitions", async () => {
    mocks.prisma.appointment.findUnique.mockResolvedValue({
      id: "appointment_1",
      customerId: "customer_1",
      noShowFeeCents: 10000,
      status: "CANCELLED",
    });

    await expect(
      updateAppointmentStatus("appointment_1", "COMPLETED" as any)
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("blocks a new booking when the customer has a pending penalty", async () => {
    const tx = {
      barber: {
        findFirst: vi.fn().mockResolvedValue({ id: "barber_1" }),
      },
      service: {
        findFirst: vi.fn().mockResolvedValue({
          id: "service_1",
          durationMinutes: 45,
          priceCents: 25000,
        }),
      },
      appointment: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
      },
      appointmentPayment: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      appointmentCancellationToken: {
        create: vi.fn().mockResolvedValue({ id: "token_1" }),
      },
      blockedSlot: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      customer: {
        findFirst: vi.fn().mockResolvedValue({
          id: "customer_1",
          penalties: [{ id: "penalty_1" }],
        }),
      },
      adminAuditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit_1" }),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(
      createAppointment({
        serviceId: "service_1",
        barberId: "barber_1",
        date: "2099-06-01",
        time: "11:00",
        paymentMethod: "CASH" as any,
        customer: {
          fullName: "Cliente Uno",
          phone: "5512345678",
        },
      })
    ).rejects.toMatchObject({ code: "CUSTOMER_LOCKED" });
    expect(tx.appointment.create).not.toHaveBeenCalled();
  });

  it("rejects past appointment times before creating records", async () => {
    const tx = {
      barber: {
        findFirst: vi.fn().mockResolvedValue({ id: "barber_1" }),
      },
      service: {
        findFirst: vi.fn().mockResolvedValue({
          id: "service_1",
          durationMinutes: 45,
          priceCents: 25000,
        }),
      },
      appointment: {
        create: vi.fn(),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(
      createAppointment({
        serviceId: "service_1",
        barberId: "barber_1",
        date: "2020-01-01",
        time: "11:00",
        paymentMethod: "CASH" as any,
        customer: {
          fullName: "Cliente Uno",
          phone: "5512345678",
        },
      })
    ).rejects.toMatchObject({ code: "PAST_APPOINTMENT" });
    expect(tx.appointment.create).not.toHaveBeenCalled();
    expect(isAppointmentInPast("2020-01-01", "10:00")).toBe(true);
  });

  it("rejects duplicate active bookings before reserving the slot", async () => {
    const tx = {
      barber: {
        findFirst: vi.fn().mockResolvedValue({ id: "barber_1" }),
      },
      service: {
        findFirst: vi.fn().mockResolvedValue({
          id: "service_1",
          durationMinutes: 45,
          priceCents: 25000,
        }),
      },
      customer: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: "customer_1" }),
        update: vi.fn().mockResolvedValue({ id: "customer_1" }),
      },
      appointment: {
        findFirst: vi.fn().mockResolvedValue({ id: "appointment_existing" }),
        findMany: vi.fn(),
        create: vi.fn(),
      },
      blockedSlot: {
        findMany: vi.fn(),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(
      createAppointment({
        serviceId: "service_1",
        barberId: "barber_1",
        date: "2099-06-01",
        time: "11:00",
        paymentMethod: "CASH" as any,
        customer: {
          fullName: "Cliente Uno",
          phone: "5512345678",
        },
      })
    ).rejects.toMatchObject({ code: "DUPLICATE_APPOINTMENT" });
    expect(tx.appointment.create).not.toHaveBeenCalled();
    expect(tx.appointment.findMany).not.toHaveBeenCalled();
    expect(tx.blockedSlot.findMany).not.toHaveBeenCalled();
  });

  it("links logged-in appointment creation to the user's customer profile", async () => {
    const appointmentDate = new Date("2099-06-01T00:00:00.000Z");
    const tx = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user_1",
          name: "Cliente Uno",
          email: "cliente@example.test",
          phone: "6141234567",
          isActive: true,
        }),
      },
      barber: {
        findFirst: vi.fn().mockResolvedValue({ id: "barber_1", name: "Tony" }),
      },
      service: {
        findFirst: vi.fn().mockResolvedValue({
          id: "service_1",
          name: "Fade",
          durationMinutes: 45,
          priceCents: 25000,
        }),
      },
      appointment: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: "appointment_1",
          appointmentDate,
          startTime: "11:00",
          endTime: "11:45",
          customer: { id: "customer_1", fullName: "Cliente Uno" },
          barber: { id: "barber_1", name: "Tony" },
          service: { id: "service_1", name: "Fade" },
          penalties: [],
          payments: [],
          cancellationTokens: [],
        }),
      },
      appointmentPayment: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      appointmentCancellationToken: {
        create: vi.fn().mockResolvedValue({ id: "token_1" }),
      },
      blockedSlot: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
      },
      customer: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "customer_1" }),
        update: vi.fn(),
      },
      adminAuditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit_1" }),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(
      createAppointment({
        userId: "user_1",
        serviceId: "service_1",
        barberId: "barber_1",
        date: "2099-06-01",
        time: "11:00",
        paymentMethod: "CASH" as any,
        customer: {
          fullName: "Cliente Uno",
          phone: "6141234567",
          email: "changed@example.test",
        },
      })
    ).resolves.toMatchObject({ id: "appointment_1" });

    expect(tx.customer.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user_1",
          email: "cliente@example.test",
          normalizedEmail: "cliente@example.test",
        }),
      })
    );
    expect(tx.appointment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          customerId: "customer_1",
        }),
      })
    );
  });

  it("expires old pending Mercado Pago holds opportunistically and audits each one", async () => {
    mocks.prisma.appointment.findMany.mockResolvedValue([
      { id: "apt_a" },
      { id: "apt_b" },
    ]);
    mocks.prisma.appointment.updateMany.mockResolvedValue({ count: 2 });
    mocks.prisma.appointmentPayment.updateMany.mockResolvedValue({ count: 2 });
    mocks.prisma.adminAuditLog.create.mockResolvedValue({ id: "audit_1" });

    await expect(expireOldPendingPaymentAppointments()).resolves.toEqual({
      appointments: 2,
      payments: 2,
    });

    expect(mocks.prisma.appointment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: "PENDING_PAYMENT",
          paymentStatus: "PENDING",
        }),
        select: { id: true },
      })
    );
    expect(mocks.prisma.appointment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { in: ["apt_a", "apt_b"] } }),
        data: expect.objectContaining({
          status: "CANCELLED",
          paymentStatus: "EXPIRED",
          cancelledBy: "SYSTEM",
        }),
      })
    );
    // One audit per expired appointment, never logging payment payload.
    expect(mocks.prisma.adminAuditLog.create).toHaveBeenCalledTimes(2);
    expect(mocks.prisma.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "APPOINTMENT_CANCELLED_BY_ADMIN",
          entityType: "Appointment",
          metadata: expect.objectContaining({
            reason: "PENDING_PAYMENT_EXPIRED",
          }),
        }),
      })
    );
  });

  it("does nothing when no PENDING_PAYMENT row is older than the cutoff", async () => {
    mocks.prisma.appointment.findMany.mockResolvedValue([]);
    mocks.prisma.appointmentPayment.updateMany.mockResolvedValue({ count: 0 });

    await expect(expireOldPendingPaymentAppointments()).resolves.toEqual({
      appointments: 0,
      payments: 0,
    });
    expect(mocks.prisma.appointment.updateMany).not.toHaveBeenCalled();
    expect(mocks.prisma.adminAuditLog.create).not.toHaveBeenCalled();
  });

  it("rejects a booking when the slot was just taken between availability fetch and submit", async () => {
    // Simulates the classic race: customer A and B both see the 11:00 slot
    // open in the UI; A wins, B's transaction now finds an overlapping
    // active appointment and must be rejected with SLOT_UNAVAILABLE.
    const tx = {
      barber: {
        findFirst: vi.fn().mockResolvedValue({ id: "barber_1", name: "Tony" }),
      },
      service: {
        findFirst: vi.fn().mockResolvedValue({
          id: "service_1",
          name: "Fade",
          durationMinutes: 45,
          priceCents: 25000,
        }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        // 1st call → duplicate-customer check returns null (no duplicate).
        // 2nd call → assertSlotIsAvailable finds the *other* customer's
        // appointment that just landed.
        findFirst: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: "apt_competitor",
            startTime: "11:00",
            endTime: "11:45",
          }),
        create: vi.fn(),
      },
      appointmentPayment: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      blockedSlot: {
        findFirst: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
      },
      customer: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "customer_2" }),
        update: vi.fn(),
      },
      adminAuditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit_1" }),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(
      createAppointment({
        serviceId: "service_1",
        barberId: "barber_1",
        date: "2099-06-01",
        time: "11:00",
        paymentMethod: "CASH" as any,
        customer: {
          fullName: "Cliente Dos",
          phone: "5512345678",
        },
      })
    ).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });
    expect(tx.appointment.create).not.toHaveBeenCalled();
  });

  it("createBlockedSlot rejects overlap with an active appointment", async () => {
    const tx = {
      barber: {
        findUnique: vi.fn().mockResolvedValue({ id: "barber_1" }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        findFirst: vi.fn().mockResolvedValue({
          id: "apt_active",
          startTime: "11:00",
          endTime: "11:45",
        }),
      },
      appointmentPayment: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      blockedSlot: {
        findFirst: vi.fn(),
        create: vi.fn(),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(
      createBlockedSlot({
        barberId: "barber_1",
        date: "2026-05-11",
        startTime: "11:00",
        endTime: "11:45",
        reason: "Walk-in",
      })
    ).rejects.toMatchObject({ code: "BLOCKED_SLOT_CONFLICT" });
    expect(tx.blockedSlot.create).not.toHaveBeenCalled();
    expect(tx.blockedSlot.findFirst).not.toHaveBeenCalled();
  });

  it("createBlockedSlot rejects overlap with an existing block", async () => {
    const tx = {
      barber: {
        findUnique: vi.fn().mockResolvedValue({ id: "barber_1" }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        findFirst: vi.fn().mockResolvedValue(null),
      },
      appointmentPayment: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      blockedSlot: {
        findFirst: vi.fn().mockResolvedValue({
          id: "blk_existing",
          startTime: "11:00",
          endTime: "11:45",
        }),
        create: vi.fn(),
      },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(
      createBlockedSlot({
        barberId: "barber_1",
        date: "2026-05-11",
        startTime: "11:00",
        endTime: "11:45",
        reason: "Walk-in",
      })
    ).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });
    expect(tx.blockedSlot.create).not.toHaveBeenCalled();
  });
});

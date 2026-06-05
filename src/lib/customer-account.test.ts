import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    appointment: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mocks.prisma,
}));

import {
  getCustomerAppointmentsForUser,
  linkUserToCustomerProfile,
} from "./customer-account";

describe("customer account helpers", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("links a user to an existing unclaimed customer profile", async () => {
    const db = {
      customer: {
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockResolvedValue({ id: "customer_1" }),
        update: vi.fn().mockResolvedValue({ id: "customer_1", userId: "user_1" }),
        create: vi.fn(),
      },
    } as any;

    await expect(
      linkUserToCustomerProfile(
        db,
        {
          id: "user_1",
          name: "Cliente Uno",
          email: "cliente@example.test",
          phone: "6141234567",
        },
        {}
      )
    ).resolves.toMatchObject({ id: "customer_1", userId: "user_1" });

    expect(db.customer.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "customer_1" },
        data: expect.objectContaining({
          userId: "user_1",
          normalizedPhone: "526141234567",
          normalizedEmail: "cliente@example.test",
        }),
      })
    );
    expect(db.customer.create).not.toHaveBeenCalled();
  });

  it("loads only appointments for the linked customer profile", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user_1",
      name: "Cliente Uno",
      email: "cliente@example.test",
      phone: "6141234567",
      role: "USER",
      isActive: true,
      customerProfile: { id: "customer_1" },
    });
    mocks.prisma.appointment.findMany.mockResolvedValue([]);

    await getCustomerAppointmentsForUser("user_1");

    expect(mocks.prisma.appointment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { customerId: "customer_1" },
      })
    );
  });
});

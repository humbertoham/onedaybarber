import { CustomerPenaltyStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  buildCustomerIdentityWhere,
  findCustomerBlockingPenalty,
  getPhoneIdentityVariants,
  normalizeEmail,
  normalizePhone,
} from "./customer-identity";

describe("customer identity helpers", () => {
  it("normalizes Mexican phone numbers and emails consistently", () => {
    expect(normalizePhone("(614) 123-4567")).toBe("526141234567");
    expect(normalizePhone("+52 614 123 4567")).toBe("526141234567");
    expect(getPhoneIdentityVariants("+52 614 123 4567")).toEqual(
      expect.arrayContaining(["526141234567", "6141234567"])
    );
    expect(normalizeEmail(" Cliente@Example.COM ")).toBe("cliente@example.com");
    expect(normalizeEmail("   ")).toBeNull();
  });

  it("builds penalty lookup clauses without exposing sensitive details", () => {
    expect(
      buildCustomerIdentityWhere({
        phone: "(614) 123-4567",
        email: "cliente@example.com",
      })
    ).toEqual(
      expect.arrayContaining([
        { normalizedPhone: "526141234567" },
        { normalizedEmail: "cliente@example.com" },
      ])
    );
  });

  it("finds a blocking pending penalty and logs the block", async () => {
    const db = {
      customer: {
        findFirst: vi.fn().mockResolvedValue({
          id: "customer_1",
          phone: "6141234567",
          email: "cliente@example.com",
          penalties: [{ id: "penalty_1", amountCents: 10000 }],
        }),
      },
      adminAuditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit_1" }),
      },
    } as any;

    await expect(
      findCustomerBlockingPenalty(db, {
        phone: "6141234567",
        email: "cliente@example.com",
        userId: "user_1",
      })
    ).resolves.toMatchObject({ id: "customer_1" });
    expect(db.customer.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([{ userId: "user_1" }]),
          penalties: { some: { status: CustomerPenaltyStatus.PENDING } },
        }),
      })
    );
    expect(db.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "BOOKING_BLOCKED_BY_PENALTY",
          entityId: "customer_1",
        }),
      })
    );
  });
});

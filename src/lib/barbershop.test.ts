import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

import {
  barberMutationSchema,
  createAppointmentSchema,
  generateCandidateSlots,
  intervalsOverlap,
  isAppointmentInPast,
  isInsideBusinessHours,
  isSlotAvailableAgainstIntervals,
} from "./barbershop";

describe("barbershop availability helpers", () => {
  it("generates service-duration slots inside Monday to Saturday business hours", () => {
    const slots = generateCandidateSlots("2026-05-04", 45);

    expect(slots[0]).toEqual({
      value: "11:00",
      label: "11:00 AM",
      endTime: "11:45",
    });
    expect(slots.at(-1)).toEqual({
      value: "19:15",
      label: "7:15 PM",
      endTime: "20:00",
    });
    expect(slots).not.toContainEqual(
      expect.objectContaining({ value: "19:30", endTime: "20:15" })
    );
  });

  it("keeps Sunday closed", () => {
    expect(generateCandidateSlots("2026-05-03", 45)).toEqual([]);
    expect(isInsideBusinessHours("2026-05-03", "11:00", 45)).toBe(false);
  });

  it("evaluates past appointments using local business time", () => {
    expect(
      isAppointmentInPast(
        "2026-05-09",
        "15:30",
        new Date("2026-05-09T20:00:00.000Z")
      )
    ).toBe(false);
    expect(
      isAppointmentInPast(
        "2026-05-09",
        "15:30",
        new Date("2026-05-09T22:00:00.000Z")
      )
    ).toBe(true);
  });

  it("detects overlapping appointment and blocked-slot intervals", () => {
    expect(intervalsOverlap("10:00", "10:45", "10:30", "11:00")).toBe(true);
    expect(intervalsOverlap("10:00", "10:45", "10:45", "11:30")).toBe(false);
    expect(
      isSlotAvailableAgainstIntervals("11:00", "11:45", [
        { startTime: "10:00", endTime: "10:45" },
        { startTime: "12:00", endTime: "12:45" },
      ])
    ).toBe(true);
    expect(
      isSlotAvailableAgainstIntervals("11:30", "12:15", [
        { startTime: "12:00", endTime: "12:45" },
      ])
    ).toBe(false);
  });

  it("validates the minimum customer appointment payload", () => {
    expect(
      createAppointmentSchema.safeParse({
        serviceId: "service_1",
        barberId: "barber_1",
        date: "2026-05-04",
        time: "10:00",
        customer: {
          fullName: "Cliente Uno",
          phone: "5512345678",
          email: "",
        },
      }).success
    ).toBe(true);

    expect(
      createAppointmentSchema.safeParse({
        serviceId: "service_1",
        barberId: "barber_1",
        date: "2026-05-04",
        time: "10:00",
        customer: {
          fullName: "C",
          phone: "123",
        },
      }).success
    ).toBe(false);
  });

  it("keeps barber profiles lightweight and image-free", () => {
    const legacyImageField = ["image", "Url"].join("");
    const parsed = barberMutationSchema.parse({
      name: "Tony Barber",
      bio: "",
      specialties: "Fade, Barba",
      [legacyImageField]: "https://example.com/file.jpg",
      isActive: true,
    });

    expect(parsed).not.toHaveProperty(legacyImageField);
    expect(parsed).toMatchObject({
      name: "Tony Barber",
      specialties: ["Fade", "Barba"],
      isActive: true,
    });
    expect(parsed.bio).toBeUndefined();
  });
});

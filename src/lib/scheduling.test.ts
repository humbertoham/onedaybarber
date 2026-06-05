import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

import {
  BLOCKING_APPOINTMENT_STATUSES,
  SchedulingConflictError,
  assertSlotIsAvailable,
  doTimeRangesOverlap,
  findOverlappingActiveAppointment,
  findOverlappingBlockedSlot,
  getAppointmentDateTimeRange,
} from "./scheduling";

describe("doTimeRangesOverlap", () => {
  it("treats touching ranges as non-overlapping", () => {
    expect(doTimeRangesOverlap("10:00", "10:45", "10:45", "11:30")).toBe(false);
    expect(doTimeRangesOverlap("11:30", "12:00", "11:00", "11:30")).toBe(false);
  });

  it("detects partial overlaps in either direction", () => {
    expect(doTimeRangesOverlap("10:00", "10:45", "10:30", "11:15")).toBe(true);
    expect(doTimeRangesOverlap("10:30", "11:15", "10:00", "10:45")).toBe(true);
    expect(doTimeRangesOverlap("10:00", "11:00", "10:30", "10:45")).toBe(true);
    expect(doTimeRangesOverlap("10:30", "10:45", "10:00", "11:00")).toBe(true);
  });

  it("rejects malformed time strings", () => {
    expect(() => doTimeRangesOverlap("10:00", "10:60", "10:00", "10:30")).toThrow();
    expect(() => doTimeRangesOverlap("10:00", "25:00", "10:00", "10:30")).toThrow();
  });
});

describe("getAppointmentDateTimeRange", () => {
  it("builds UTC instants for a valid input", () => {
    const range = getAppointmentDateTimeRange({
      date: "2026-05-11",
      startTime: "10:00",
      endTime: "10:45",
    });
    expect(range.startDateTime.toISOString()).toBe("2026-05-11T10:00:00.000Z");
    expect(range.endDateTime.toISOString()).toBe("2026-05-11T10:45:00.000Z");
  });

  it("rejects malformed input", () => {
    expect(() =>
      getAppointmentDateTimeRange({
        date: "11-05-2026",
        startTime: "10:00",
        endTime: "10:45",
      })
    ).toThrow();
    expect(() =>
      getAppointmentDateTimeRange({
        date: "2026-05-11",
        startTime: "10:00",
        endTime: "10:00",
      })
    ).toThrow();
  });
});

describe("BLOCKING_APPOINTMENT_STATUSES", () => {
  it("blocks the slot for PENDING / PENDING_PAYMENT / CONFIRMED only", () => {
    expect([...BLOCKING_APPOINTMENT_STATUSES]).toEqual([
      "PENDING",
      "PENDING_PAYMENT",
      "CONFIRMED",
    ]);
    expect(BLOCKING_APPOINTMENT_STATUSES).not.toContain("CANCELLED");
    expect(BLOCKING_APPOINTMENT_STATUSES).not.toContain("NO_SHOW");
    expect(BLOCKING_APPOINTMENT_STATUSES).not.toContain("COMPLETED");
  });
});

describe("findOverlappingActiveAppointment", () => {
  afterEach(() => vi.clearAllMocks());

  function makeDb(returnValue: unknown) {
    const findFirst = vi.fn().mockResolvedValue(returnValue);
    const db = { appointment: { findFirst } } as never;
    return { db, findFirst };
  }

  const baseParams = {
    barberId: "barber_1",
    appointmentDate: new Date("2026-05-11T00:00:00.000Z"),
    startTime: "10:00",
    endTime: "10:45",
  };

  it("queries with the expected scoped where clause", async () => {
    const { db, findFirst } = makeDb(null);
    await findOverlappingActiveAppointment(db, baseParams);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        barberId: "barber_1",
        appointmentDate: baseParams.appointmentDate,
        status: { in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED"] },
        AND: [
          { startTime: { lt: "10:45" } },
          { endTime: { gt: "10:00" } },
        ],
      },
      select: { id: true, startTime: true, endTime: true },
    });
  });

  it("supports ignoring a specific appointment id", async () => {
    const { db, findFirst } = makeDb(null);
    await findOverlappingActiveAppointment(db, {
      ...baseParams,
      ignoreAppointmentId: "apt_existing",
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { not: "apt_existing" },
        }),
      })
    );
  });

  it("returns the first overlap found", async () => {
    const { db } = makeDb({ id: "apt_1", startTime: "10:30", endTime: "11:15" });
    await expect(findOverlappingActiveAppointment(db, baseParams)).resolves.toEqual({
      id: "apt_1",
      startTime: "10:30",
      endTime: "11:15",
    });
  });
});

describe("findOverlappingBlockedSlot", () => {
  afterEach(() => vi.clearAllMocks());

  it("queries blockedSlot with date and range filters", async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const db = { blockedSlot: { findFirst } } as never;
    await findOverlappingBlockedSlot(db, {
      barberId: "barber_1",
      appointmentDate: new Date("2026-05-11T00:00:00.000Z"),
      startTime: "11:00",
      endTime: "12:00",
      ignoreBlockedSlotId: "blk_1",
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        barberId: "barber_1",
        blockDate: new Date("2026-05-11T00:00:00.000Z"),
        id: { not: "blk_1" },
        AND: [
          { startTime: { lt: "12:00" } },
          { endTime: { gt: "11:00" } },
        ],
      },
      select: { id: true, startTime: true, endTime: true },
    });
  });
});

describe("assertSlotIsAvailable", () => {
  afterEach(() => vi.clearAllMocks());

  const params = {
    barberId: "barber_1",
    appointmentDate: new Date("2026-05-11T00:00:00.000Z"),
    startTime: "10:00",
    endTime: "10:45",
  };

  it("resolves when no overlap exists", async () => {
    const db = {
      appointment: { findFirst: vi.fn().mockResolvedValue(null) },
      blockedSlot: { findFirst: vi.fn().mockResolvedValue(null) },
    } as never;
    await expect(assertSlotIsAvailable(db, params)).resolves.toBeUndefined();
  });

  it("throws OVERLAPPING_APPOINTMENT first when both conflicts exist", async () => {
    const db = {
      appointment: {
        findFirst: vi
          .fn()
          .mockResolvedValue({ id: "apt_1", startTime: "10:30", endTime: "11:15" }),
      },
      blockedSlot: {
        findFirst: vi.fn().mockResolvedValue({ id: "blk_1", startTime: "10:00", endTime: "10:45" }),
      },
    } as never;
    await expect(assertSlotIsAvailable(db, params)).rejects.toBeInstanceOf(
      SchedulingConflictError
    );
    await expect(assertSlotIsAvailable(db, params)).rejects.toMatchObject({
      kind: "OVERLAPPING_APPOINTMENT",
      conflictId: "apt_1",
    });
  });

  it("throws OVERLAPPING_BLOCKED_SLOT when only a block conflicts", async () => {
    const db = {
      appointment: { findFirst: vi.fn().mockResolvedValue(null) },
      blockedSlot: {
        findFirst: vi.fn().mockResolvedValue({ id: "blk_2", startTime: "10:00", endTime: "10:45" }),
      },
    } as never;
    await expect(assertSlotIsAvailable(db, params)).rejects.toMatchObject({
      kind: "OVERLAPPING_BLOCKED_SLOT",
      conflictId: "blk_2",
    });
  });
});

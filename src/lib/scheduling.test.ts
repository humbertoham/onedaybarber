import { describe, expect, it } from "vitest";
import { ALL_HOURS, DEFAULT_WEEK, bookingWindow, hourSchema, instant, shiftMonth, slotState, storedRange, weekSchema } from "./scheduling";

const baseline = {
  date: "2026-12-07", range: { start: "11:00", end: "12:00" }, business: DEFAULT_WEEK,
  barber: null, blocks: [], reservations: [], active: true, bookingDays: 30,
  now: new Date("2026-12-07T15:00:00Z"),
};

describe("hourly scheduling", () => {
  it("derives calendar months and the booking window from the business date", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(bookingWindow(4, new Date("2027-01-01T04:00:00Z"))).toEqual({ today: "2026-12-31", lastDate: "2027-01-04" });
  });

  it("uses full hours and translates local time to UTC", () => {
    expect(ALL_HOURS).toHaveLength(24);
    expect(ALL_HOURS.at(-1)).toEqual({ start: "23:00", end: "24:00" });
    expect(instant("2026-12-07", "11:00").toISOString()).toBe("2026-12-07T17:00:00.000Z");
    expect(instant("2026-12-07", "24:00").toISOString()).toBe("2026-12-08T06:00:00.000Z");
    expect(hourSchema.safeParse("11:30").success).toBe(false);
    expect(instant("2026-06-15", "00:00").toISOString()).toBe("2026-06-15T06:00:00.000Z");
  });

  it.each([
    ["working", {}, "available"],
    ["inactive barber", { active: false }, "unavailable"],
    ["past", { now: new Date("2026-12-07T17:00:00Z") }, "unavailable"],
    ["outside window", { date: "2027-02-01" }, "unavailable"],
    ["outside working hours", { range: { start: "10:00", end: "11:00" } }, "unavailable"],
    ["break overlaps the hour", { barber: [{ day: 1, start: "11:00", end: "11:30" }, { day: 1, start: "12:00", end: "20:00" }] }, "unavailable"],
    ["touching shifts cover the hour", { barber: [{ day: 1, start: "11:00", end: "11:30" }, { day: 1, start: "11:30", end: "20:00" }] }, "available"],
    ["exception closes the date", { exception: [] }, "unavailable"],
    ["exception opens the date", { barber: [], exception: [{ start: "11:00", end: "12:00" }] }, "available"],
    ["admin block", { blocks: [{ start: "11:30", end: "12:00" }] }, "blocked"],
    ["legacy overlap", { reservations: [{ start: "10:45", end: "11:15" }] }, "occupied"],
    ["boundary touches without overlap", { reservations: [{ start: "10:45", end: "11:00" }] }, "available"],
  ] as const)("%s", (_name, overrides, result) => {
    expect(slotState({ ...baseline, ...structuredClone(overrides) } as Parameters<typeof slotState>[0])).toBe(result);
  });

  it("rejects inverted and overlapping intervals; treats malformed legacy rows conservatively", () => {
    expect(weekSchema.safeParse([{ day: 1, start: "17:00", end: "15:00" }]).success).toBe(false);
    expect(weekSchema.safeParse([
      { day: 1, start: "11:00", end: "15:00" }, { day: 1, start: "14:00", end: "16:00" },
    ]).success).toBe(false);
    expect(storedRange({ startTime: "29:00", endTime: "30:00" })).toEqual({ start: "00:00", end: "24:00" });
  });
});

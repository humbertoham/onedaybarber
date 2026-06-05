import { describe, expect, it } from "vitest";
import { getTodayInputValue } from "./utils";

describe("date input helpers", () => {
  it("formats today in the business time zone instead of UTC", () => {
    expect(getTodayInputValue(new Date("2026-06-06T01:00:00.000Z"))).toBe(
      "2026-06-05"
    );
  });
});

import { describe, expect, it } from "vitest";
import {
  generateCancellationToken,
  getAppointmentStartDate,
  getSelfCancellationDeadline,
  hashCancellationToken,
} from "./appointment-tokens";

describe("appointment cancellation tokens", () => {
  it("generates non-predictable tokens and hashes them deterministically", () => {
    const first = generateCancellationToken();
    const second = generateCancellationToken();

    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThan(30);
    expect(hashCancellationToken(first)).toBe(hashCancellationToken(first));
    expect(hashCancellationToken(first)).not.toBe(first);
  });

  it("calculates appointment start and self-cancellation deadline", () => {
    expect(getAppointmentStartDate("2026-05-09", "15:30").toISOString()).toBe(
      "2026-05-09T21:30:00.000Z"
    );
    expect(getSelfCancellationDeadline("2026-05-09", "15:30").toISOString()).toBe(
      "2026-05-09T18:30:00.000Z"
    );
  });
});

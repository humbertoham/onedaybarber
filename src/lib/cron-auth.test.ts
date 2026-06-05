import { describe, expect, it } from "vitest";
import { validateCronAuthorization } from "./cron-auth";

describe("cron auth", () => {
  it("rejects requests when CRON_SECRET is missing", () => {
    expect(validateCronAuthorization("Bearer anything", {})).toEqual({
      ok: false,
      reason: "CRON_SECRET_MISSING",
    });
  });

  it("rejects missing or invalid bearer tokens", () => {
    const env = { CRON_SECRET: "safe-secret" };

    expect(validateCronAuthorization(null, env)).toEqual({
      ok: false,
      reason: "UNAUTHORIZED",
    });
    expect(validateCronAuthorization("Bearer wrong", env)).toEqual({
      ok: false,
      reason: "UNAUTHORIZED",
    });
  });

  it("accepts the configured bearer token", () => {
    expect(
      validateCronAuthorization("Bearer safe-secret", {
        CRON_SECRET: "safe-secret",
      })
    ).toEqual({ ok: true });
  });
});

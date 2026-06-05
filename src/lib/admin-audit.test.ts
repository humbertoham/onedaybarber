import { describe, expect, it } from "vitest";
import { sanitizeAuditMetadata } from "./admin-audit";

describe("admin audit metadata sanitizer", () => {
  it("redacts sensitive audit metadata fields", () => {
    expect(
      sanitizeAuditMetadata({
        email: "cliente@example.test",
        password: "secret",
        passwordHash: "hash",
        cancellationToken: "raw-token",
        webhookPayload: { unsafe: true },
      })
    ).toEqual({
      email: "cliente@example.test",
      password: "[redacted]",
      passwordHash: "[redacted]",
      cancellationToken: "[redacted]",
      webhookPayload: "[redacted]",
    });
  });
});

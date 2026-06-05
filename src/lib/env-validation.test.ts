import { describe, expect, it } from "vitest";
import { formatEnvValidation, validateRuntimeEnv } from "./env-validation";

describe("environment validation", () => {
  it("reports missing required runtime variables", () => {
    const result = validateRuntimeEnv({}, { nodeEnv: "production" });

    expect(result.ok).toBe(false);
    expect(result.missing).toEqual(
      expect.arrayContaining([
        "DATABASE_URL",
        "JWT_SECRET",
        "NEXT_PUBLIC_SITE_URL",
        "MERCADO_PAGO_ACCESS_TOKEN",
        "MERCADO_PAGO_WEBHOOK_SECRET",
        "RESEND_API_KEY",
        "RESEND_FROM_EMAIL",
        "CRON_SECRET",
      ])
    );
  });

  it("allows Mercado Pago to stay optional until configured", () => {
    const result = validateRuntimeEnv(
      {
        DATABASE_URL: "postgresql://example",
        JWT_SECRET: "secret",
        NEXT_PUBLIC_SITE_URL: "https://oneday.example",
        RESEND_API_KEY: "re_test",
        RESEND_FROM_EMAIL: "ONE DAY Barbería <no-reply@onedaybarberia.mx>",
        CRON_SECRET: "cron-secret",
      },
      { nodeEnv: "production", mercadoPagoEnabled: false }
    );

    expect(result.ok).toBe(true);
    expect(result.missing).not.toContain("MERCADO_PAGO_ACCESS_TOKEN");
  });

  it("fails on risky production site URLs and formats output", () => {
    const result = validateRuntimeEnv(
      {
        DATABASE_URL: "postgresql://example",
        JWT_SECRET: "secret",
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
        MERCADO_PAGO_ACCESS_TOKEN: "APP_USR-token",
        MERCADO_PAGO_WEBHOOK_SECRET: "webhook-secret",
        RESEND_API_KEY: "re_test",
        RESEND_FROM_EMAIL: "ONE DAY Barbería <no-reply@onedaybarberia.mx>",
        CRON_SECRET: "cron-secret",
      },
      { nodeEnv: "production" }
    );

    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        "NEXT_PUBLIC_SITE_URL must not use localhost in production.",
      ])
    );
    expect(formatEnvValidation(result)).toContain("Errors");
  });

  it("requires email, cron, and Mercado Pago webhook production env", () => {
    const result = validateRuntimeEnv(
      {
        DATABASE_URL: "postgresql://example",
        JWT_SECRET: "secret",
        NEXT_PUBLIC_SITE_URL: "https://oneday.example",
        MERCADO_PAGO_ACCESS_TOKEN: "APP_USR-token",
      },
      { nodeEnv: "production" }
    );

    expect(result.ok).toBe(false);
    expect(result.missing).toEqual(
      expect.arrayContaining([
        "MERCADO_PAGO_WEBHOOK_SECRET",
        "RESEND_API_KEY",
        "RESEND_FROM_EMAIL",
        "CRON_SECRET",
      ])
    );
  });

  it("rejects non-production Mercado Pago tokens in production unless sandbox is explicitly allowed", () => {
    const result = validateRuntimeEnv(
      {
        DATABASE_URL: "postgresql://example",
        JWT_SECRET: "secret",
        NEXT_PUBLIC_SITE_URL: "https://oneday.example",
        MERCADO_PAGO_ACCESS_TOKEN: "TEST-token",
        MERCADO_PAGO_WEBHOOK_SECRET: "webhook-secret",
        RESEND_API_KEY: "re_test",
        RESEND_FROM_EMAIL: "ONE DAY Barbería <no-reply@onedaybarberia.mx>",
        CRON_SECRET: "cron-secret",
      },
      { nodeEnv: "production" }
    );

    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      "MERCADO_PAGO_ACCESS_TOKEN must be a production APP_USR token."
    );
  });
});

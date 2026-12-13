import { mkdtempSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { projectEnvironment } from "../../scripts/project-env.mjs";
import { sessionCookieOptions } from "./session-cookie";

let directory: string;
beforeEach(() => { directory = mkdtempSync(join(tmpdir(), "oneday-auth-test-")); });
afterEach(() => {
  vi.unstubAllEnvs();
  for (const file of readdirSync(directory)) unlinkSync(join(directory, file));
  rmdirSync(directory);
});

const main = "postgresql://localhost/catalog";
const demo = "postgresql://localhost/catalog_demo";

describe("project environment", () => {
  it("uses root settings in local commands even when another database or administrator was inherited", () => {
    writeFileSync(join(directory, ".env"), [
      "DATABASE_URL=" + main, "DEMO_DATABASE_URL=" + demo,
      "SEED_ADMIN_EMAIL=local@example.test", "DEMO_SEED_ADMIN_EMAIL=demo@example.test",
      "SEED_ADMIN_PASSWORD='fixture-$literal-password'", "JWT_SECRET=local-signing-key",
    ].join("\n"));
    const inherited = { DATABASE_URL: demo, SEED_ADMIN_EMAIL: "demo@example.test", R2_ACCESS_KEY_ID: "inherited",
      JWT_SECRET: "inherited", VERCEL: "1", VERCEL_ENV: "preview" };
    expect(projectEnvironment("project", inherited, directory)).toMatchObject({
      DATABASE_URL: main, SEED_ADMIN_EMAIL: "local@example.test",
      SEED_ADMIN_PASSWORD: "fixture-$literal-password", JWT_SECRET: "local-signing-key",
    });
    expect(projectEnvironment("project", inherited, directory).R2_ACCESS_KEY_ID).toBeUndefined();
    expect(projectEnvironment("demo", inherited, directory)).toMatchObject({
      DATABASE_URL: demo, SEED_ADMIN_EMAIL: "demo@example.test", JWT_SECRET: "", ONE_DAY_DEMO: "1",
    });
  });

  it.each([".env.development", ".env.production", ".env.test"])(
    "reports %s without exposing its contents", (file) => {
      writeFileSync(join(directory, file), "DATABASE_URL=redacted-fixture-value");
      expect(() => projectEnvironment("project", {}, directory)).toThrow(file);
      expect(() => projectEnvironment("project", {}, directory)).not.toThrow("redacted-fixture-value");
    },
  );

  it("keeps Vercel project variables and confines QA overrides to a loopback QA database", () => {
    const platform = { VERCEL: "1", VERCEL_ENV: "production", DATABASE_URL: "postgresql://remote.example.test/catalog" };
    expect(projectEnvironment("project", platform, directory)).toEqual(platform);
    expect(() => projectEnvironment("qa", platform, directory)).toThrow("Vercel");
    expect(() => projectEnvironment("qa", { BOOKING_TEST_DATABASE_URL: platform.DATABASE_URL }, directory)).toThrow("loopback");
    expect(projectEnvironment("qa", { BOOKING_TEST_DATABASE_URL: "postgresql://localhost/catalog_qa" }, directory).DATABASE_URL)
      .toBe("postgresql://localhost/catalog_qa");
  });
});

it("sets a host-only HttpOnly cookie on loopback and requires Secure for HTTPS and Vercel", () => {
  vi.stubEnv("VERCEL", "");
  const attributes = sessionCookieOptions(new Request("http://localhost:3000/api/auth/login"));
  expect(attributes).toEqual({ httpOnly: true, sameSite: "lax", path: "/", secure: false });
  expect(sessionCookieOptions(new Request("https://barber.example.test/api/auth/login")).secure).toBe(true);
  expect(sessionCookieOptions(new Request("http://barber.example.test/api/auth/login")).secure).toBe(true);
  vi.stubEnv("VERCEL", "1");
  expect(sessionCookieOptions(new Request("http://localhost:3000/api/auth/login")).secure).toBe(true);
});

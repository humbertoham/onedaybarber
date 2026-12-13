import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

const url = process.env.BOOKING_TEST_DATABASE_URL;
if (!url) throw new Error("Set BOOKING_TEST_DATABASE_URL to a migrated local test database.");
const postgres = new URL(url);
if (!["localhost", "127.0.0.1", "[::1]"].includes(postgres.hostname) || !/_qa$/.test(postgres.pathname)) {
  throw new Error("Browser tests require a localhost database ending in _qa.");
}

const baseURL = "http://localhost:3294";
const demo = process.env.BOOKING_TEST_DEMO === "1";
const qaCommand = "node scripts/run-with-env.mjs qa ";

export default defineConfig({
  testDir: "./tests/browser",
  testIgnore: demo ? undefined : ["**/demo.spec.ts", "**/services-catalog.spec.ts"],
  fullyParallel: false,
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL, trace: "retain-on-failure", locale: "es-MX", timezoneId: "Pacific/Auckland" },
  webServer: {
    command: (demo ? qaCommand + "script seed-demo.mjs && " : "") + qaCommand + "script seed-barbershop.mjs && " +
      qaCommand + "next " + (process.env.PLAYWRIGHT_SERVER_MODE === "production" ? "start" : "dev") + " --hostname localhost --port 3294",
    url: baseURL + "/login",
    reuseExistingServer: false,
    timeout: 90_000,
    env: {
      BOOKING_TEST_DATABASE_URL: url,
      JWT_SECRET: randomBytes(32).toString("hex"),
      SEED_ADMIN_EMAIL: "booking-browser-qa@example.test",
      SEED_ADMIN_PASSWORD: "booking-browser-test-password",
      NEXT_PUBLIC_SITE_URL: baseURL,
      ONE_DAY_DEMO: demo ? "1" : "0",
    },
  },
});

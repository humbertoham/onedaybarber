import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const shadowFiles = [".env.local", ...["development", "production", "test"].flatMap((mode) => [
  ".env." + mode + ".local", ".env." + mode,
])];
const managed = /^(DATABASE_URL(?:_UNPOOLED)?|JWT_SECRET|NEXT_PUBLIC_SITE_URL|SEED_ADMIN_(?:EMAIL|PASSWORD|NAME)|R2_[A-Z_]+|ONE_DAY_DEMO(?:_DATABASE)?|DEMO_[A-Z_]+)$/i;
const loopback = ["localhost", "127.0.0.1", "[::1]"];

/** @param {Record<string, string | undefined>} inherited */
export function projectEnvironment(profile = "project", inherited = process.env, directory = projectRoot) {
  const primary = join(directory, ".env");
  if (inherited.VERCEL === "1" && !existsSync(primary)) {
    if (profile !== "project") throw new Error("Local environment profiles are unavailable on Vercel.");
    return { ...inherited };
  }

  const conflicts = shadowFiles.filter((file) => existsSync(join(directory, file)));
  if (conflicts.length) throw new Error("Move the settings you need into .env and set aside these overriding files: " + conflicts.join(", "));
  const values = existsSync(primary) ? parseEnv(readFileSync(primary, "utf8")) : {};
  const env = Object.fromEntries(Object.entries(inherited).filter(([name]) => !managed.test(name)));
  for (const [name, value] of Object.entries(values)) {
    if (name !== "NODE_ENV" && !name.startsWith("DEMO_")) env[name] = value;
  }
  delete env.NODE_ENV;
  delete env.VERCEL;
  delete env.VERCEL_ENV;

  if (profile === "demo") {
    const target = databaseUrl(values.DEMO_DATABASE_URL);
    if (!target || !loopback.includes(target.hostname) || !/_demo$/.test(target.pathname) ||
        target.searchParams.has("host") || target.hash) {
      throw new Error("Set DEMO_DATABASE_URL in .env to a dedicated loopback PostgreSQL database ending in _demo.");
    }
    for (const name of ["DATABASE_URL", "JWT_SECRET", "SEED_ADMIN_EMAIL", "SEED_ADMIN_PASSWORD", "SEED_ADMIN_NAME"]) {
      env[name] = values["DEMO_" + name] ?? "";
    }
    env.DATABASE_URL_UNPOOLED = "";
    env.ONE_DAY_DEMO = "1";
    env.NEXT_PUBLIC_SITE_URL = values.DEMO_NEXT_PUBLIC_SITE_URL || "http://localhost:3002";
  } else if (profile === "qa") {
    const target = databaseUrl(inherited.BOOKING_TEST_DATABASE_URL);
    if (!target || !loopback.includes(target.hostname) || !/_qa$/.test(target.pathname) ||
        target.searchParams.has("host") || target.hash) {
      throw new Error("The QA profile requires a loopback BOOKING_TEST_DATABASE_URL ending in _qa.");
    }
    delete env.DATABASE_URL_UNPOOLED;
    for (const name of ["JWT_SECRET", "SEED_ADMIN_EMAIL", "SEED_ADMIN_PASSWORD", "SEED_ADMIN_NAME", "NEXT_PUBLIC_SITE_URL", "ONE_DAY_DEMO"]) {
      env[name] = inherited[name] ?? "";
    }
    env.DATABASE_URL = inherited.BOOKING_TEST_DATABASE_URL;
  } else if (profile !== "project") {
    throw new Error("Unknown environment profile.");
  }
  return env;
}

export function databaseUrl(value) {
  const parsed = URL.canParse(value ?? "") ? new URL(value) : null;
  return parsed?.hostname && ["postgres:", "postgresql:"].includes(parsed.protocol) ? parsed : null;
}

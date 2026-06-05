import { timingSafeEqual } from "node:crypto";

type EnvMap = Record<string, string | undefined>;

export type CronAuthResult =
  | { ok: true }
  | { ok: false; reason: "CRON_SECRET_MISSING" | "UNAUTHORIZED" };

export function validateCronAuthorization(
  authorizationHeader: string | null,
  env: EnvMap = process.env
): CronAuthResult {
  const secret = env.CRON_SECRET?.trim();
  if (!secret) {
    return { ok: false, reason: "CRON_SECRET_MISSING" };
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from((authorizationHeader ?? "").trim());

  if (expected.length !== received.length) {
    return { ok: false, reason: "UNAUTHORIZED" };
  }

  return timingSafeEqual(expected, received)
    ? { ok: true }
    : { ok: false, reason: "UNAUTHORIZED" };
}

import { createHmac, randomInt } from "node:crypto";
import { isIP } from "node:net";
import { prisma } from "@/lib/prisma";

export function getClientIp(req: Request) {
  // Vercel supplies this header. Local requests share a bucket on loopback.
  if (!process.env.VERCEL) return "local";
  const value = req.headers.get("x-vercel-forwarded-for")?.trim();
  return value && isIP(value) ? value : "unknown";
}

export async function consumeRateLimit(key: string, options: { limit: number; windowMs: number }) {
  const digest = createHmac("sha256", process.env.JWT_SECRET!).update("rate:" + key).digest("hex");
  const [bucket] = await prisma.$queryRaw<{ count: number; retryAfter: number }[]>`
    INSERT INTO "BookingRateLimit" ("key", "count", "expiresAt")
    VALUES (${digest}, 1, CURRENT_TIMESTAMP + ${options.windowMs} * INTERVAL '1 millisecond')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "BookingRateLimit"."expiresAt" <= CURRENT_TIMESTAMP THEN 1
                     ELSE LEAST("BookingRateLimit"."count", ${options.limit}) + 1 END,
      "expiresAt" = CASE WHEN "BookingRateLimit"."expiresAt" <= CURRENT_TIMESTAMP THEN EXCLUDED."expiresAt"
                         ELSE "BookingRateLimit"."expiresAt" END
    RETURNING "count", GREATEST(1, CEIL(EXTRACT(EPOCH FROM ("expiresAt" - CURRENT_TIMESTAMP))))::int AS "retryAfter"
  `;
  if (randomInt(50) === 0) {
    await prisma.$executeRaw`DELETE FROM "BookingRateLimit" WHERE "expiresAt" < CURRENT_TIMESTAMP`.catch(() => {});
  }
  return { limited: bucket.count > options.limit, retryAfter: bucket.retryAfter };
}

export function rateLimited(retryAfter: number) {
  return Response.json({ error: "RATE_LIMITED", message: "Demasiados intentos. Intenta de nuevo más tarde." }, {
    status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(retryAfter) },
  });
}

import { rejectedOrigin } from "@/lib/request-origin";
import { z } from "zod";
import { cancelAppointment, tokenSchema } from "@/lib/appointment-cancellation";
import { json, barbershopErrorResponse } from "@/lib/barbershop-api";
import { consumeRateLimit, getClientIp, rateLimited } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    if (rejectedOrigin(req)) return json({ error: "FORBIDDEN" }, 403);
    const { token } = z.object({ token: tokenSchema }).parse(await req.json());
    const limit = await consumeRateLimit("cancel:" + getClientIp(req), { limit: 30, windowMs: 600_000 });
    if (limit.limited) return rateLimited(limit.retryAfter);
    await cancelAppointment(token);
    return json({ ok: true });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

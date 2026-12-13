import { z } from "zod";
import { getGuestAppointmentSlots, rescheduleGuestAppointment, tokenSchema } from "@/lib/appointment-cancellation";
import { json, barbershopErrorResponse } from "@/lib/barbershop-api";
import { consumeRateLimit, getClientIp, rateLimited } from "@/lib/rate-limit";
import { dateSchema, hourSchema } from "@/lib/scheduling";
import { rejectedOrigin } from "@/lib/request-origin";

const query = z.discriminatedUnion("action", [
  z.object({ action: z.literal("slots"), token: tokenSchema, date: dateSchema }),
  z.object({ action: z.literal("move"), token: tokenSchema, date: dateSchema, time: hourSchema }),
]);

export async function POST(req: Request) {
  try {
    if (rejectedOrigin(req)) return json({ error: "FORBIDDEN" }, 403);
    const input = query.parse(await req.json());
    const limit = await consumeRateLimit("reschedule:" + getClientIp(req), { limit: 60, windowMs: 600_000 });
    if (limit.limited) return rateLimited(limit.retryAfter);
    if (input.action === "slots") return json({ items: await getGuestAppointmentSlots(input.token, input.date) });
    await rescheduleGuestAppointment(input.token, input.date, input.time);
    return json({ ok: true });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

import { rejectedOrigin } from "@/lib/request-origin";
import { z } from "zod";
import { bookingSchema, createAppointment, publicAppointment } from "@/lib/barbershop";
import { barbershopErrorResponse, json } from "@/lib/barbershop-api";
import { consumeRateLimit, getClientIp, rateLimited } from "@/lib/rate-limit";

const publicBooking = bookingSchema.extend({
  acceptedPolicy: z.literal(true),
  website: z.literal("").optional(),
  paymentMethod: z.literal("CASH").optional(),
});

export async function POST(req: Request) {
  try {
    if (rejectedOrigin(req)) return json({ error: "FORBIDDEN" }, 403);
    const input = publicBooking.parse(await req.json());
    const [ip, phone] = await Promise.all([
      consumeRateLimit("booking-ip:" + getClientIp(req), { limit: 40, windowMs: 900_000 }),
      consumeRateLimit("booking-phone:" + input.customer.phone, { limit: 8, windowMs: 900_000 }),
    ]);
    if (ip.limited || phone.limited) return rateLimited(Math.max(ip.limited ? ip.retryAfter : 0, phone.limited ? phone.retryAfter : 0));

    const { row, token, replayed } = await createAppointment(bookingSchema.parse(input));
    return json({
      item: publicAppointment(row),
      confirmationUrl: "/reservar/exito/" + token,
      cancellationUrl: "/cancelar/" + token,
    }, replayed ? 200 : 201);
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

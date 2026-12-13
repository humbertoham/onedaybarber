import { z } from "zod";
import { getAvailableSlots } from "@/lib/barbershop";
import { barbershopErrorResponse, json } from "@/lib/barbershop-api";
import { dateSchema, idSchema } from "@/lib/scheduling";

const query = z.object({ barberId: idSchema, serviceId: idSchema, date: dateSchema });

export async function GET(req: Request) {
  try {
    const params = query.parse(Object.fromEntries(new URL(req.url).searchParams));
    return json({ items: await getAvailableSlots(params) });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

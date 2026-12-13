import { z } from "zod";
import { getPublicCalendar } from "@/lib/barbershop";
import { barbershopErrorResponse, json } from "@/lib/barbershop-api";
import { dateSchema, idSchema, startOfWeek } from "@/lib/scheduling";

const criteria = z.object({ serviceId: idSchema, barberId: idSchema.optional() });
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).refine((value) => dateSchema.safeParse(value + "-01").success);
const query = z.union([
  criteria.extend({ month }).strict(),
  criteria.extend({ week: dateSchema.refine((date) => startOfWeek(date) === date) }).strict(),
  criteria.extend({ date: dateSchema }).strict(),
]);

export async function GET(req: Request) {
  try {
    const input = query.parse(Object.fromEntries(new URL(req.url).searchParams));
    return json(await getPublicCalendar(input));
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

import { z } from "zod";
import { admin } from "@/app/api/admin/_utils";
import { getAvailableSlots } from "@/lib/barbershop";
import { json } from "@/lib/barbershop-api";
import { dateSchema, idSchema } from "@/lib/scheduling";

const query = z.object({ date: dateSchema, barberId: idSchema, serviceId: idSchema, ignoreId: idSchema.optional() });

export const GET = admin(async (req) =>
  json({ items: await getAvailableSlots(query.parse(Object.fromEntries(req.nextUrl.searchParams)), true) }),
);

import { getBarbers } from "@/lib/catalog";
import { barbershopErrorResponse, json } from "@/lib/barbershop-api";

export async function GET() {
  try {
    return json({ items: await getBarbers(true) });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

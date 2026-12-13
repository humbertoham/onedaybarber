import { getServices } from "@/lib/catalog";
import { barbershopErrorResponse, json } from "@/lib/barbershop-api";

export async function GET() {
  try {
    return json({ items: await getServices(true) });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

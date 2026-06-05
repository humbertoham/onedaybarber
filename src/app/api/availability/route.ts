import { NextRequest, NextResponse } from "next/server";
import { getAvailableSlots } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const barberId = url.searchParams.get("barberId") ?? "";
    const serviceId = url.searchParams.get("serviceId") ?? "";
    const date = url.searchParams.get("date") ?? "";

    const items = await getAvailableSlots(barberId, serviceId, date);
    return NextResponse.json({ items });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

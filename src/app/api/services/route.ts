import { NextResponse } from "next/server";
import { getActiveServices } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

export async function GET() {
  try {
    const items = await getActiveServices();
    return NextResponse.json({ items });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

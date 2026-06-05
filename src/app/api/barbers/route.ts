import { NextResponse } from "next/server";
import { getActiveBarbers } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

export async function GET() {
  try {
    const items = await getActiveBarbers();
    return NextResponse.json({ items });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

import { CustomerPenaltyStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/api/admin/_utils";
import { getCustomerPenalties } from "@/lib/barbershop";
import { barbershopErrorResponse } from "@/lib/barbershop-api";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  try {
    const url = new URL(req.url);
    const statusParam = url.searchParams.get("status");
    const status =
      statusParam && statusParam in CustomerPenaltyStatus
        ? CustomerPenaltyStatus[statusParam as keyof typeof CustomerPenaltyStatus]
        : undefined;
    const items = await getCustomerPenalties({ status });
    return NextResponse.json({ items });
  } catch (error) {
    return barbershopErrorResponse(error);
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/app/api/admin/_utils";
import { getRecentAuditLogs } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  const url = new URL(req.url);
  const limit = Number(url.searchParams.get("limit") ?? 12);
  const items = await getRecentAuditLogs(Number.isFinite(limit) ? limit : 12, {
    action: url.searchParams.get("action") ?? undefined,
    entityType: url.searchParams.get("entityType") ?? undefined,
    entityId: url.searchParams.get("entityId") ?? undefined,
  });
  return NextResponse.json({ items });
}

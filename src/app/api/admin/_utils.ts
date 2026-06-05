import { NextRequest, NextResponse } from "next/server";

import { getAuthFromRequest } from "@/lib/auth";
import { prisma as sharedPrisma } from "@/lib/prisma";
import { isAdminRole, isSuperAdminRole } from "@/lib/roles";

export const prisma = sharedPrisma;

export async function getUserFromSession(req: NextRequest) {
  const auth = await getAuthFromRequest(req);
  const userId = auth?.sub ? String(auth.sub) : null;
  if (!userId) {
    return null;
  }

  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });
}

// returns NextResponse if NOT admin, or null if ok
export async function requireAdmin(req: NextRequest) {
  const user = await getUserFromSession(req);

  if (!user || user.isActive === false || !isAdminRole(user.role)) {
    return NextResponse.json(
      { error: "UNAUTHORIZED" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  return null as NextResponse | null;
}

// returns NextResponse if NOT super admin, or null if ok
export async function requireSuperAdmin(req: NextRequest) {
  const user = await getUserFromSession(req);

  if (!user || user.isActive === false || !isSuperAdminRole(user.role)) {
    return NextResponse.json(
      { error: "UNAUTHORIZED" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  return null as NextResponse | null;
}

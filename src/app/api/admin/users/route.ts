import type { Prisma, Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { hash } from "@/lib/hash";
import { logAdminAudit } from "@/lib/admin-audit";
import { parseRole } from "@/lib/roles";
import {
  buildUserAuditMetadata,
  normalizeEmailForLogin,
  normalizeName,
  passwordPolicyMessage,
  validatePassword,
} from "@/lib/user-management";

import {
  getUserFromSession,
  prisma,
  requireAdmin,
  requireSuperAdmin,
} from "../_utils";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const roleFilter = parseRole(searchParams.get("role"));
  const activeParam = searchParams.get("active");
  const isActiveFilter =
    activeParam === "true" ? true : activeParam === "false" ? false : undefined;
  const takeParam = Number(searchParams.get("take") ?? 50);
  const take = Number.isFinite(takeParam) ? Math.min(Math.max(takeParam, 1), 100) : 50;

  const where: Prisma.UserWhereInput = {};
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
    ];
  }
  if (roleFilter) where.role = roleFilter as Role;
  if (typeof isActiveFilter === "boolean") where.isActive = isActiveFilter;

  const items = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      bookingBlocked: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: "desc" },
    take,
  });

  return NextResponse.json({ items });
}

/**
 * POST /api/admin/users
 *
 * Body: { name, email, role, password, isActive? }
 * Permissions: SUPER_ADMIN only.
 */
export async function POST(req: NextRequest) {
  const authError = await requireSuperAdmin(req);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const data = (body ?? {}) as Record<string, unknown>;
  const name = normalizeName(data.name);
  const email = normalizeEmailForLogin(data.email);
  const role = parseRole(data.role) as Role | null;
  const isActive = data.isActive !== false;

  if (!name) {
    return NextResponse.json({ error: "INVALID_NAME" }, { status: 400 });
  }
  if (!email) {
    return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });
  }
  if (!role) {
    return NextResponse.json({ error: "INVALID_ROLE" }, { status: 400 });
  }

  const passwordCheck = validatePassword(data.password);
  if (!passwordCheck.ok) {
    return NextResponse.json(
      {
        error: passwordCheck.code,
        message: passwordPolicyMessage(passwordCheck.code),
      },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: "EMAIL_IN_USE" }, { status: 409 });
  }

  const passwordHash = await hash(String(data.password));
  const actor = await getUserFromSession(req);

  const created = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
      isActive,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  await logAdminAudit(prisma, {
    actorId: actor?.id ?? null,
    action: "USER_CREATED",
    entityType: "User",
    entityId: created.id,
    metadata: buildUserAuditMetadata({
      targetUserId: created.id,
      targetEmail: created.email,
      newRole: created.role,
      newActive: created.isActive,
      newName: created.name,
    }),
  });

  if (role === "SUPER_ADMIN") {
    await logAdminAudit(prisma, {
      actorId: actor?.id ?? null,
      action: "SUPER_ADMIN_CREATED",
      entityType: "User",
      entityId: created.id,
      metadata: buildUserAuditMetadata({
        targetUserId: created.id,
        targetEmail: created.email,
        newRole: created.role,
      }),
    });
  }

  return NextResponse.json({ item: created }, { status: 201 });
}

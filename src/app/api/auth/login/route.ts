import { NextResponse } from "next/server";

import { compareHash } from "@/lib/hash";
import { signToken } from "@/lib/jwt";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit, maskEmail } from "@/lib/api-security";
import { logAdminAudit } from "@/lib/admin-audit";
import { getClientIp } from "@/lib/rate-limit";
import { isAdminRole } from "@/lib/roles";
import { loginSchema } from "@/lib/zod";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID" }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();
  const limited = await enforceRateLimit(
    req,
    `login:${getClientIp(req)}:${normalizedEmail}`,
    {
      limit: 5,
      windowMs: 10 * 60 * 1000,
    },
    {
      action: "SECURITY_RATE_LIMIT_HIT",
      entityType: "Auth",
      entityId: "login",
      metadata: { email: maskEmail(normalizedEmail), route: "/api/auth/login" },
    }
  );
  if (limited) return limited;

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      passwordHash: true,
    },
  });

  if (!user || !user.isActive || !(await compareHash(password, user.passwordHash))) {
    await logAdminAudit(prisma, {
      actorId: null,
      action: "LOGIN_FAILED",
      entityType: "Auth",
      entityId: "login",
      metadata: {
        email: maskEmail(normalizedEmail),
        ip: getClientIp(req),
      },
    });
    return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
  }

  const token = signToken({ sub: user.id, role: user.role, email: user.email });

  const res = NextResponse.json(
    {
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );

  res.cookies.set("session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  if (isAdminRole(user.role)) {
    await logAdminAudit(prisma, {
      actorId: user.id,
      action: "LOGIN_SUCCESS_ADMIN",
      entityType: "User",
      entityId: user.id,
      metadata: {
        email: maskEmail(user.email),
        role: user.role,
      },
    });
  }

  return res;
}

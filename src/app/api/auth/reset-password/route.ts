import { NextResponse } from "next/server";

import { hash } from "@/lib/hash";
import { hashPasswordResetToken } from "@/lib/password-reset-tokens";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { passwordPolicyMessage, validatePassword } from "@/lib/user-management";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const rate = await consumeRateLimit(`reset-password:${getClientIp(req)}`, {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });

    if (rate.limited) {
      return NextResponse.json(
        { error: "RATE_LIMITED" },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfter) },
        }
      );
    }

    const body = (await req.json().catch(() => null)) as {
      token?: unknown;
      password?: unknown;
    } | null;

    const token =
      typeof body?.token === "string" ? body.token.trim() : "";
    const password =
      typeof body?.password === "string" ? body.password : "";

    if (!token) {
      return NextResponse.json({ error: "INVALID" }, { status: 400 });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.ok) {
      return NextResponse.json(
        {
          error: passwordCheck.code,
          message: passwordPolicyMessage(passwordCheck.code),
        },
        { status: 400 }
      );
    }

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token: hashPasswordResetToken(token) },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
      },
    });

    if (!resetToken) {
      return NextResponse.json({ error: "TOKEN_INVALID" }, { status: 400 });
    }

    if (resetToken.expiresAt < new Date()) {
      await prisma.passwordResetToken
        .delete({ where: { id: resetToken.id } })
        .catch(() => null);

      return NextResponse.json({ error: "TOKEN_INVALID" }, { status: 400 });
    }

    const passwordHash = await hash(password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.deleteMany({
        where: { userId: resetToken.userId },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("RESET_PASSWORD_ERROR", error);
    return NextResponse.json({ error: "ERROR" }, { status: 500 });
  }
}

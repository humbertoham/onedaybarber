import { rejectedOrigin } from "@/lib/request-origin";
import { compareHash } from "@/lib/hash";
import { getJwtSecret, passwordSessionTag, signToken } from "@/lib/jwt";
import { prisma } from "@/lib/prisma";
import { getClientIp, consumeRateLimit, rateLimited } from "@/lib/rate-limit";
import { isAdminRole } from "@/lib/roles";
import { loginSchema } from "@/lib/zod";
import { json } from "@/lib/barbershop-api";
import { sessionCookie, sessionCookieOptions, sessionLifetime } from "@/lib/session-cookie";
import { Prisma } from "@prisma/client";

export async function POST(req: Request) {
  if (rejectedOrigin(req)) return json({ error: "FORBIDDEN", message: "Solicitud no autorizada." }, 403);
  const input = loginSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return json({ error: "INVALID_INPUT", message: "Revisa el correo y la contraseña." }, 400);
  const { email, password } = input.data;
  let stage = "configuration";
  try {
    getJwtSecret();
    stage = "rate-limit";
    const ip = getClientIp(req);
    const [accountLimit, ipLimit] = await Promise.all([
      consumeRateLimit("login-account:" + ip + ":" + email, { limit: 5, windowMs: 600_000 }),
      consumeRateLimit("login-ip:" + ip, { limit: 30, windowMs: 600_000 }),
    ]);
    if (accountLimit.limited || ipLimit.limited) return rateLimited(Math.max(accountLimit.retryAfter, ipLimit.retryAfter));
    stage = "account";
    const accounts = await prisma.user.findMany({
      where: { email: { equals: email, mode: "insensitive" } }, take: 2,
      select: { id: true, role: true, isActive: true, passwordHash: true },
    });
    const user = accounts.length === 1 ? accounts[0] : null;
    if (!user?.isActive || !isAdminRole(user.role) || !(await compareHash(password, user.passwordHash))) {
      return json({ error: "INVALID_CREDENTIALS", message: "Correo o contraseña incorrectos." }, 401);
    }
    stage = "session";
    const response = json({ ok: true });
    const token = signToken({ sub: user.id, role: user.role, credentialTag: passwordSessionTag(user.passwordHash) });
    response.cookies.set(sessionCookie, token, {
      ...sessionCookieOptions(req), maxAge: sessionLifetime,
    });
    return response;
  } catch (error) {
    const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code
      : error instanceof Prisma.PrismaClientInitializationError ? error.errorCode ?? "DB_INITIALIZATION" : "AUTH_FAILURE";
    console.error("ADMIN_LOGIN_UNAVAILABLE", stage, code);
    return json({ error: "AUTH_UNAVAILABLE", message: "El acceso del equipo no está disponible por el momento. Intenta más tarde." }, 503);
  }
}

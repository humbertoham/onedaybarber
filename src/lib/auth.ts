import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { passwordSessionTag, verifyToken } from "./jwt";
import { prisma } from "./prisma";
import { isAdminRole } from "./roles";
import { sessionCookie } from "./session-cookie";

function verify(raw?: string | null) {
  if (!raw) return null;
  try {
    const session = verifyToken(raw);
    return typeof session?.sub === "string" && session.sub && isAdminRole(session.role) ? session : null;
  } catch {
    return null;
  }
}

function sessionId(raw: string) {
  return "admin-logout:" + createHash("sha256").update(raw).digest("hex");
}

async function authorize(raw?: string | null) {
  if (!raw) return null;
  const session = verify(raw);
  if (!session?.credentialTag) return null;
  const [user, revocation] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.sub }, select: { role: true, isActive: true, passwordHash: true } }),
    prisma.adminAuditLog.findUnique({ where: { id: sessionId(raw) }, select: { id: true } }),
  ]);
  return !revocation && user?.isActive && isAdminRole(user.role) &&
    session.credentialTag === passwordSessionTag(user.passwordHash) ? session : null;
}

export async function getAuth() {
  return authorize((await cookies()).get(sessionCookie)?.value);
}

function sessionFromCookie(req: Request) {
  const prefix = sessionCookie + "=";
  return req.headers.get("cookie")?.split(";").map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix))?.slice(prefix.length);
}

export async function getAuthFromRequest(req: Request) {
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  return (await authorize(sessionFromCookie(req))) ?? authorize(bearer);
}

export async function revokeAuth(req: Request) {
  const raw = sessionFromCookie(req);
  const session = verify(raw);
  if (!raw || !session?.credentialTag) return;
  const id = sessionId(raw);
  await prisma.adminAuditLog.createMany({
    skipDuplicates: true,
    data: { id, action: "ADMIN_LOGOUT", actorId: session.sub, entityType: "AdminSession", entityId: session.sub },
  });
}

import { revokeAuth } from "@/lib/auth";
import { json } from "@/lib/barbershop-api";
import { rejectedOrigin } from "@/lib/request-origin";
import { sessionCookie, sessionCookieOptions } from "@/lib/session-cookie";

export async function POST(req: Request) {
  if (rejectedOrigin(req)) return json({ error: "FORBIDDEN", message: "Solicitud no autorizada." }, 403);
  try {
    await revokeAuth(req);
    const response = json({ ok: true });
    response.cookies.set(sessionCookie, "", { ...sessionCookieOptions(req), maxAge: 0, expires: new Date(0) });
    return response;
  } catch {
    console.error("ADMIN_LOGOUT_UNAVAILABLE");
    return json({ error: "AUTH_UNAVAILABLE", message: "No pudimos cerrar tu sesión. Intenta de nuevo." }, 503);
  }
}

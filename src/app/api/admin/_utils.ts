import type { NextRequest } from "next/server";
import { rejectedOrigin } from "@/lib/request-origin";
import { getAuthFromRequest } from "@/lib/auth";
import { barbershopErrorResponse, json } from "@/lib/barbershop-api";

export function admin<Args extends unknown[]>(handler: (req: NextRequest, adminId: string, ...args: Args) => Promise<Response> | Response) {
  return async (req: NextRequest, ...args: Args) => {
    try {
      if (req.method !== "GET" && rejectedOrigin(req)) {
        return json({ error: "FORBIDDEN", message: "Solicitud no autorizada." }, 403);
      }
      const session = await getAuthFromRequest(req);
      if (!session) {
        return json({ error: "UNAUTHORIZED", message: "Inicia sesión como administrador." }, 401);
      }
      return await handler(req, session.sub, ...args);
    } catch (error) {
      return barbershopErrorResponse(error);
    }
  };
}

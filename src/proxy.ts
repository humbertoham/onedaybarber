import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { sessionCookie } from "./lib/session-cookie";

export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.replace(/\/$/, "") === "/admin/login") return NextResponse.next();

  const login = new URL("/admin/login", req.url);
  login.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  const token = req.cookies.get(sessionCookie)?.value;
  if (!token || !process.env.JWT_SECRET) return NextResponse.redirect(login);
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET), { algorithms: ["HS256"] });
    if (payload.role !== "ADMIN" && payload.role !== "SUPER_ADMIN") {
      return NextResponse.redirect(new URL("/no-autorizado", req.url));
    }
    if (!payload.sub || typeof payload.credentialTag !== "string") return NextResponse.redirect(login);
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(login);
  }
}

export const config = { matcher: ["/admin/:path*"] };

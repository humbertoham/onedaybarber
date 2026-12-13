export const sessionCookie = "session";
export const sessionLifetime = 7 * 24 * 60 * 60;

export function sessionCookieOptions(request: Request) {
  const url = new URL(request.url);
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return { httpOnly: true, sameSite: "lax" as const, path: "/", secure: process.env.VERCEL === "1" || !localHttp };
}

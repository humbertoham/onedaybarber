import type { NextRequest } from "next/server";

export function rejectedOrigin(req: Request | NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const currentOrigin = "nextUrl" in req ? req.nextUrl.origin : new URL(req.url).origin;
  // Vercel may rewrite the internal origin while retaining the public host.
  const publicHost = process.env.VERCEL ? req.headers.get("x-forwarded-host") : null;
  return origin !== currentOrigin && (!publicHost || origin !== "https://" + publicHost);
}

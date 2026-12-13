import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { isDemoEnvironment } from "@/lib/booking-publication";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  if (isDemoEnvironment()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}

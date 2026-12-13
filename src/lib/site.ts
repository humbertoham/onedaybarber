import type { Metadata } from "next";
import { BRAND } from "@/lib/constants";

export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
export const siteDescription = "Cortes de cabello y barba en Chihuahua. Consulta precios y horarios, elige a tu barbero y reserva en línea. Paga en efectivo en la barbería.";
export const socialImage = { url: "/one-day-social.png", width: 1200, height: 630, alt: BRAND.name };
export const privateRobots = { index: false, follow: false };

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const fullTitle = title + " | " + BRAND.name;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: fullTitle, description, url: path, siteName: BRAND.name, images: [socialImage], locale: "es_MX", type: "website" },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [socialImage.url] },
  };
}

import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.name,
    short_name: BRAND.shortName,
    lang: "es-MX",
    start_url: "/",
    display: "standalone",
    theme_color: "#171714",
    background_color: "#f8f7f3",
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/one-day-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

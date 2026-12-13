import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

const pages = ["/", "/servicios", "/cortes", "/barberos", "/calendario", "/nosotros", "/contacto", "/reservar", "/privacidad", "/terminos", "/politicas/cancelacion"];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map((path) => ({ url: new URL(path, siteUrl).href }));
}

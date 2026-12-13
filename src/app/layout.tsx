import "./globals.css";
import type { Metadata } from "next";
import localFont from "next/font/local";
import { BRAND } from "@/lib/constants";
import { siteDescription, siteUrl } from "@/lib/site";

const archivo = localFont({
  src: "./fonts/archivo-latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-archivo",
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: BRAND.name, template: "%s | " + BRAND.name },
  description: siteDescription,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="es-MX" className={archivo.variable}><body>{children}</body></html>;
}

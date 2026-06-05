import "./globals.css";
import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "ONE DAY Barbería | Cortes, barba y citas",
  description:
    "Agenda tu cita en ONE DAY Barbería. Cortes, barba y atención profesional con una experiencia auténtica.",
  openGraph: {
    title: "ONE DAY Barbería | Cortes, barba y citas",
    description:
      "Agenda tu cita en ONE DAY Barbería. Cortes, barba y atención profesional con una experiencia auténtica.",
    url: siteUrl,
    siteName: "ONE DAY Barbería",
    images: [{ url: "/images/logo.png", width: 900, height: 900 }],
    locale: "es_MX",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ONE DAY Barbería | Cortes, barba y citas",
    description:
      "Agenda tu cita en ONE DAY Barbería. Cortes, barba y atención profesional con una experiencia auténtica.",
    images: ["/images/logo.png"],
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${inter.variable} ${jakarta.variable}`}
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  );
}

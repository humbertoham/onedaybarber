import Footer from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { isDemoEnvironment } from "@/lib/booking-publication";
import { privateRobots } from "@/lib/site";

export const dynamic = "force-dynamic";
export function generateMetadata() {
  return isDemoEnvironment() ? { robots: privateRobots } : {};
}

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a className="skip-link btn-primary" href="#contenido">Ir al contenido</a>
      <Navbar />
      {isDemoEnvironment() && <p className="border-b border-border bg-cream px-4 py-2 text-center text-sm font-semibold">
        Demostración · Precios, perfiles y reservas de prueba
      </p>}
      <main id="contenido" tabIndex={-1} className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

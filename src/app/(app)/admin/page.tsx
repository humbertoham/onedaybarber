import Link from "next/link";
import { FiArrowUpRight } from "react-icons/fi";
import AdminDashboardClient from "@/components/admin/AdminDashboardClient";
import AdminHeader from "@/components/admin/AdminHeader";
import { getSettings } from "@/lib/barbershop";
import { isDemoEnvironment } from "@/lib/booking-publication";

export default async function Page() {
  const settings = await getSettings();
  return <>
    <AdminHeader title="Resumen" action={<Link href="/admin/calendario" className="btn-primary">Abrir calendario <FiArrowUpRight aria-hidden="true" /></Link>} />
    {settings.bookingReviewRequired && <section className="mb-4 rounded-sm border border-border bg-cream p-4" aria-label="Publicación de la agenda">
      <h2 className="font-bold">{isDemoEnvironment() ? "Agenda de demostración" : "Revisión de la agenda en línea"}</h2>
      <p className="my-1 text-sm text-muted">Revisa el personal, los servicios, los horarios y las fotos antes de aceptar citas reales.</p>
      <Link href="/admin/ajustes" className="text-link">Revisar configuración <FiArrowUpRight aria-hidden="true" /></Link>
    </section>}
    <AdminDashboardClient />
  </>;
}

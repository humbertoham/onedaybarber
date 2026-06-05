import Link from "next/link";
import type { Metadata } from "next";
import { FiCheckCircle } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import Container from "@/components/ui/Container";
import OutcomeCard from "@/components/booking/OutcomeCard";
import { CONTACT } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Pago aprobado | ONE DAY Barbería",
  description: "Tu pago fue aprobado y tu cita quedó en proceso de confirmación.",
};

export default function ReservaExitoPage() {
  return (
    <section className="section surface-cream relative overflow-hidden">
      <Container className="relative">
        <OutcomeCard
          tone="success"
          icon={<FiCheckCircle className="h-8 w-8" aria-hidden />}
          kicker="Pago aprobado"
          title="Gracias. Tu cita está en camino."
          description="Mercado Pago nos notificará el pago y el sistema marcará tu cita como confirmada cuando el webhook sea procesado. El equipo de ONE DAY puede enviarte confirmación manual por WhatsApp si es necesario. Guarda tu link de cancelación por si necesitas hacer cambios con anticipación."
          footer={
            <>
              <Link href="/reservar" className="btn-outline rounded-full px-6">
                Nueva reserva
              </Link>
              <Link href={CONTACT.whatsappHref} className="btn-whatsapp rounded-full px-6">
                <FaWhatsapp aria-hidden />
                Contactar por WhatsApp
              </Link>
            </>
          }
        />
      </Container>
    </section>
  );
}

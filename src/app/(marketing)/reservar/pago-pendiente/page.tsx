import Link from "next/link";
import type { Metadata } from "next";
import { FiClock } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import Container from "@/components/ui/Container";
import OutcomeCard from "@/components/booking/OutcomeCard";
import { CONTACT } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Pago pendiente | ONE DAY Barbería",
  description: "Tu pago está pendiente de confirmación por Mercado Pago.",
};

export default function ReservaPagoPendientePage() {
  return (
    <section className="section surface-cream relative overflow-hidden">
      <Container className="relative">
        <OutcomeCard
          tone="warning"
          icon={<FiClock className="h-8 w-8" aria-hidden />}
          kicker="Pago pendiente"
          title="Estamos esperando la confirmación."
          description="Tu cita queda reservada temporalmente mientras Mercado Pago confirma el resultado. Si el pago expira o falla, el horario se liberará. Si tienes dudas, escríbenos por WhatsApp. ONE DAY también puede darte seguimiento manual para confirmar el estado de tu reserva."
          footer={
            <>
              <Link href="/reservar" className="btn-outline rounded-full px-6">
                Volver a reservar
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

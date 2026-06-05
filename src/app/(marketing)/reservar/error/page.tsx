import Link from "next/link";
import type { Metadata } from "next";
import { FiAlertCircle } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import Container from "@/components/ui/Container";
import OutcomeCard from "@/components/booking/OutcomeCard";
import { CONTACT } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Pago no completado | ONE DAY Barbería",
  description: "El pago no se completó. Puedes intentar de nuevo o elegir efectivo.",
};

export default function ReservaErrorPage() {
  return (
    <section className="section surface-cream relative overflow-hidden">
      <Container className="relative">
        <OutcomeCard
          tone="danger"
          icon={<FiAlertCircle className="h-8 w-8" aria-hidden />}
          kicker="Pago no completado"
          title="No se hizo ningún cargo confirmado."
          description="Mercado Pago no aprobó el pago o el proceso fue cancelado. Puedes intentar de nuevo, elegir pago en efectivo o contactarnos para revisar tu caso."
          footer={
            <>
              <Link href="/reservar" className="btn-outline rounded-full px-6">
                Intentar de nuevo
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

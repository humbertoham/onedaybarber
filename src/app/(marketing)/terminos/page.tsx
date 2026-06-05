import Link from "next/link";
import { CONTACT } from "@/lib/constants";

export const metadata = {
  title: "Términos y Condiciones | ONE DAY Barbería",
  description:
    "Consulta las condiciones de reserva, pago, cancelación y uso del sitio de ONE DAY Barbería.",
};

const UPDATED_AT = "8 de mayo de 2026";

const sections = [
  {
    title: "Reservas",
    text: "Las citas dependen de disponibilidad de servicio, barbero, fecha y horario. El sistema vuelve a validar la disponibilidad antes de registrar una cita.",
  },
  {
    title: "Pagos",
    text: "Puedes pagar en efectivo al finalizar tu servicio o pagar en línea con Mercado Pago. ONE DAY no almacena datos de tarjeta; Mercado Pago procesa esa información.",
  },
  {
    title: "Confirmación",
    text: "Las citas con pago en efectivo pueden quedar pendientes de confirmación. Las citas con Mercado Pago se confirman cuando el proveedor aprueba el pago y el sistema procesa la notificación.",
  },
  {
    title: "Cancelaciones y no-show",
    text: "Si no puedes asistir, cancela con anticipación usando tu enlace seguro o contactando directamente a la barbería. Si no asistes y no cancelas, ONE DAY Barbería podrá aplicar una cuota de $100 MXN o bloquear temporalmente nuevas reservas hasta aclarar la situación.",
  },
  {
    title: "Disponibilidad del servicio",
    text: "Los horarios pueden ajustarse por operación, bloqueos internos, descanso de barberos o situaciones fuera de control. Si ocurre un cambio, buscaremos comunicarnos contigo.",
  },
];

export default function TerminosPage() {
  return (
    <section className="section bg-white">
      <div className="container-app">
        <div className="max-w-3xl">
          <p className="text-xs font-black uppercase text-brand-dark">Legal</p>
          <h1 className="mt-3 text-4xl font-black text-neutral-950">
            Términos y Condiciones
          </h1>
          <p className="mt-3 text-sm text-neutral-500">
            Última actualización: {UPDATED_AT}
          </p>
          <p className="mt-5 leading-7 text-neutral-600">
            Estos términos explican cómo funciona la reserva en ONE DAY
            Barbería. Son una base práctica y deben revisarse legalmente antes
            de producción.
          </p>
        </div>

        <div className="mt-10 grid gap-4">
          {sections.map((section) => (
            <article
              key={section.title}
              className="rounded-2xl border border-stone-200 bg-cream p-6"
            >
              <h2 className="text-xl font-black text-neutral-950">
                {section.title}
              </h2>
              <p className="mt-3 leading-7 text-neutral-600">{section.text}</p>
            </article>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-stone-200 bg-white p-6">
          <h2 className="text-xl font-black text-neutral-950">Contacto</h2>
          <p className="mt-3 leading-7 text-neutral-600">
            Para dudas sobre estos términos, escribe a{" "}
            <a href={`mailto:${CONTACT.email}`} className="font-bold underline">
              {CONTACT.email}
            </a>{" "}
            o visita la página de{" "}
            <Link href="/contacto" className="font-bold underline">
              contacto
            </Link>
            .
          </p>
        </div>

        {/* TODO Phase 6: legal review before production launch. */}
      </div>
    </section>
  );
}

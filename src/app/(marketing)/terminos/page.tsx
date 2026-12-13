import Link from "next/link";
import { CASH_CONFIRMATION, CASH_METHOD, CONTACT } from "@/lib/constants";
import { publicMetadata } from "@/lib/site";

export const metadata = publicMetadata("/terminos", "Términos y condiciones", "Consulta las condiciones de reserva, pago, cancelación y uso del sitio de ONE DAY Barbería.");

const UPDATED_AT = "5 de diciembre de 2026";

const sections = [
  {
    title: "Reservas",
    text: "Las citas dependen de disponibilidad de servicio, barbero, fecha y horario. El sistema vuelve a validar la disponibilidad antes de registrar una cita.",
  },
  {
    title: "Pagos",
    text: CASH_METHOD,
  },
  {
    title: "Confirmación",
    text: CASH_CONFIRMATION + " Conservamos el precio confirmado al reservar.",
  },
  {
    title: "Cancelaciones e inasistencias",
    text: "Si no puedes asistir, cancela con anticipación usando tu enlace seguro o contactando directamente a la barbería. Si no asistes y no cancelas, ONE DAY Barbería podrá aplicar una cuota de $100 MXN. Consulta la política de cancelación para obtener más información.",
  },
  {
    title: "Disponibilidad del servicio",
    text: "Los horarios pueden ajustarse por operación, bloqueos internos, descanso de barberos o situaciones fuera de control. Si ocurre un cambio, buscaremos comunicarnos contigo.",
  },
];

export default function TerminosPage() {
  return (
    <section className="section">
      <div className="container-app">
        <div className="max-w-3xl">
          <h1 className="page-title">
            Términos y condiciones
          </h1>
          <p className="mt-3 text-sm text-muted">
            Última actualización: {UPDATED_AT}
          </p>
          <p className="mt-5 leading-7 text-muted">
            Estos términos explican cómo funciona la reserva en ONE DAY
            Barbería. Cada cita nueva dura 60 minutos.
          </p>
        </div>

        <div className="mt-9 max-w-3xl divide-y divide-border border-y border-border">
          {sections.map((section) => (
            <article
              key={section.title}
              className="py-5"
            >
              <h2 className="text-xl font-semibold">
                {section.title}
              </h2>
              <p className="mt-3 leading-7 text-muted">{section.text}</p>
            </article>
          ))}
        </div>

        <div className="mt-7 max-w-3xl">
          <h2 className="text-xl font-semibold">Contacto</h2>
          <p className="mt-3 leading-7 text-muted">
            Para dudas sobre estos términos, escribe a{" "}
            <a href={`mailto:${CONTACT.email}`} className="font-bold underline">
              {CONTACT.email}
            </a>{" "}
            o visita la página de{" "}
            <Link href="/contacto" className="font-bold underline">
              contacto
            </Link>.{" "}
            Consulta la <Link href="/politicas/cancelacion" className="font-bold underline">política de cancelación</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}

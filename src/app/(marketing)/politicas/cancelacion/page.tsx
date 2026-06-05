import Link from "next/link";
import { CONTACT } from "@/lib/constants";

export const metadata = {
  title: "Política de Cancelación | ONE DAY Barbería",
  description:
    "Conoce la política de cancelación, no-show y pagos de ONE DAY Barbería.",
};

const points = [
  {
    title: "Cancela con anticipación",
    text: "Si no puedes asistir, usa tu enlace seguro de cancelación antes del límite o avísanos lo antes posible para liberar el espacio.",
  },
  {
    title: "No-show",
    text: "Si reservas y no asistes sin cancelar, ONE DAY Barbería podrá aplicar una cuota de $100 MXN o bloquear temporalmente nuevas reservas hasta aclarar la situación.",
  },
  {
    title: "Pago en efectivo",
    text: "Si eliges efectivo, pagarás en barbería al finalizar tu servicio. La cita puede quedar pendiente de confirmación.",
  },
  {
    title: "Mercado Pago",
    text: "Si pagas en línea, tu cita se confirma cuando Mercado Pago apruebe el pago. Si el pago falla o expira, el horario puede liberarse.",
  },
  {
    title: "Cómo cancelar",
    text: "Usa el enlace de cancelación que recibes al reservar. Si tu cita está muy próxima y el enlace ya no permite cancelar, contáctanos por WhatsApp o teléfono.",
  },
  {
    title: "Citas pagadas",
    text: "Si pagaste con Mercado Pago, la cancelación no genera reembolso automático. Administración revisará si aplica y se pondrá en contacto contigo.",
  },
];

export default function PoliticaCancelacionPage() {
  return (
    <section className="section surface-cream relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] h-[28rem] w-[28rem] rounded-full bg-brand/10 blur-[140px]"
      />
      <div className="container-app relative">
        <div className="max-w-3xl">
          <span className="kicker">Políticas</span>
          <h1 className="mt-4 font-display text-4xl font-bold leading-[1.05] tracking-tight text-neutral-950 md:text-5xl">
            Cancelación y no-show
          </h1>
          <p className="mt-5 text-base leading-7 text-neutral-600 md:text-lg md:leading-8">
            La regla es simple: cuidamos tu tiempo y el de nuestros barberos.
            Si algo cambia, avísanos con anticipación y encontramos la mejor forma
            de resolverlo.
          </p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {points.map((point, idx) => (
            <article
              key={point.title}
              className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.3)] transition hover:-translate-y-0.5"
            >
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-soft text-xs font-bold text-brand-dark">
                {idx + 1}
              </span>
              <h2 className="mt-3 font-display text-lg font-bold text-neutral-950">
                {point.title}
              </h2>
              <p className="mt-2 leading-7 text-neutral-600">{point.text}</p>
            </article>
          ))}
        </div>

        <div className="surface-dark mt-10 overflow-hidden rounded-3xl border border-white/10 p-6 text-white sm:p-8">
          <h2 className="font-display text-2xl font-bold tracking-tight md:text-3xl">
            ¿Necesitas cancelar o aclarar una cita?
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-white/75">
            Escríbenos directo. Preferimos resolver con claridad antes que cerrar
            la puerta a una próxima visita.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href={CONTACT.whatsappHref} className="btn-whatsapp rounded-full px-6">
              WhatsApp
            </Link>
            <Link
              href="/contacto"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-2.5 text-sm font-bold text-white transition hover:border-white/40 hover:bg-white/10"
            >
              Contacto
            </Link>
          </div>
        </div>

        {/* TODO Phase 6: legal review before production launch. */}
      </div>
    </section>
  );
}

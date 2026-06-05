import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";
import { barbers } from "@/data/barbers";
import Container from "@/components/ui/Container";
import InitialsAvatar from "@/components/ui/InitialsAvatar";
import SectionHeading from "@/components/ui/SectionHeading";
import StatusBadge from "@/components/ui/StatusBadge";

type BarbersSectionProps = {
  showAll?: boolean;
};

export function BarbersSection({ showAll = false }: BarbersSectionProps) {
  const visible = showAll ? barbers : barbers.slice(0, 3);

  return (
    <section className="section surface-cream">
      <Container>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Equipo"
            title="Barberos preparados para crecer con agenda real."
            description="La estructura ya contempla especialidades, estado activo y disponibilidad futura por barbero."
          />
          {!showAll && (
            <Link
              href="/barberos"
              className="inline-flex items-center gap-2 self-start rounded-full border border-stone-200 bg-white px-5 py-2.5 text-sm font-bold text-neutral-900 transition hover:border-brand hover:text-brand-dark md:self-auto"
            >
              Ver equipo
              <FiArrowRight aria-hidden />
            </Link>
          )}
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {visible.map((barber) => (
            <article
              key={barber.id}
              className="group overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-5 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.4)] transition hover:-translate-y-0.5 hover:shadow-[0_30px_60px_-32px_rgba(23,23,23,0.45)]"
            >
              <div className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-grid-soft opacity-10"
                />
                <InitialsAvatar
                  name={barber.name}
                  decorative
                  className="relative h-24 w-24 text-3xl"
                />
              </div>
              <div className="mt-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-bold text-neutral-950">
                      {barber.name}
                    </h3>
                    <p className="mt-1 text-sm font-bold text-brand-dark">{barber.role}</p>
                  </div>
                  <StatusBadge tone={barber.acceptsBookings ? "success" : "neutral"}>
                    {barber.acceptsBookings ? "Agenda" : "Próximo"}
                  </StatusBadge>
                </div>
                <p className="mt-3 text-sm leading-6 text-neutral-600">{barber.bio}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {barber.specialties.map((specialty) => (
                    <span
                      key={specialty}
                      className="rounded-full bg-cream px-3 py-1 text-xs font-bold text-neutral-700 ring-1 ring-stone-200"
                    >
                      {specialty}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}

export default BarbersSection;

import Link from "next/link";
import { FiArrowUpRight, FiUser } from "react-icons/fi";
import Container from "@/components/ui/Container";
import BarberAvatar from "@/components/ui/BarberAvatar";
import type { Barber } from "@/lib/types";

export default function BarbersSection({ barbers, bookableIds, showAll = false }: { barbers: Barber[]; bookableIds: string[]; showAll?: boolean }) {
  const visible = showAll ? barbers : barbers.slice(0, 3);
  const Heading = showAll ? "h1" : "h2";
  const BarberHeading = showAll ? "h2" : "h3";
  return <section className="section barbers-commercial" aria-labelledby="titulo-barberos">
    <Container>
      <header className="commercial-section-header">
        <div><Heading id="titulo-barberos" className={showAll ? "page-title" : "section-title"}>{showAll ? "Nuestros barberos" : "Elige quién te atiende"}</Heading>
          <p className="commercial-lead">Consulta los perfiles del equipo. También puedes buscar un horario con cualquier barbero disponible.</p>
        </div>
        {!showAll && visible.length > 0 && <Link href="/barberos" className="text-link">Ver el equipo <FiArrowUpRight aria-hidden="true" /></Link>}
      </header>
      {visible.length ? <div className="barbers-grid">
        {visible.map((barber) => <article key={barber.id} className="barber-card">
          <div className={"barber-image " + (barber.imageUrl ? "" : "barber-image-fallback")}>
            <BarberAvatar name={barber.name} imageUrl={barber.imageUrl} portrait />
          </div>
          <div className="p-4">
            <BarberHeading className="break-words text-xl font-bold">{barber.name}</BarberHeading>
            {barber.isDemo && <p className="mt-1 text-xs font-semibold text-muted">Perfil de demostración</p>}
            {!!barber.specialties?.length && <p className="mt-1 break-words text-sm text-muted">{barber.specialties.join(" · ")}</p>}
            {barber.bio && <p className="mt-2 break-words text-sm leading-relaxed">{barber.bio}</p>}
            {bookableIds.includes(barber.id) && <Link href={"/calendario?barbero=" + encodeURIComponent(barber.id) + "#agenda"} className="text-link mt-2"
              aria-label={"Consultar horarios de " + barber.name}>Consultar horarios <FiArrowUpRight aria-hidden="true" /></Link>}
          </div>
        </article>)}
      </div> : <div className="agenda-empty">
        <FiUser aria-hidden="true" /><div>
          <p className="font-semibold">Los perfiles del equipo están pendientes de publicación.</p>
          <Link href="/contacto" className="text-link">Contactar a la barbería <FiArrowUpRight aria-hidden="true" /></Link>
        </div>
      </div>}
    </Container>
  </section>;
}

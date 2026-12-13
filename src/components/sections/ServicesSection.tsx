import Link from "next/link";
import { FiArrowUpRight, FiClock } from "react-icons/fi";
import type { EditorialPhoto } from "@/data/editorialPhotos";
import Container from "@/components/ui/Container";
import EditorialImage from "@/components/ui/EditorialImage";
import ServicePhoto from "@/components/ui/ServicePhoto";
import type { Service } from "@/lib/types";
import { formatDuration, formatMXNFromCents } from "@/lib/utils";

export default function ServicesSection({ services, photo, bookableIds }: { services: Service[]; photo: EditorialPhoto; bookableIds: string[] }) {
  const visible = services.slice(0, 4);
  return <section className="section services-commercial" aria-labelledby="titulo-servicios">
    <Container className="services-layout">
      <EditorialImage photo={photo} className="services-photo" sizes="(max-width: 767px) 94vw, 48vw" />
      <div className="services-body min-w-0">
        <header className="mb-5">
          <h2 id="titulo-servicios" className="section-title">Corte y barba</h2>
          <p className="commercial-lead">Consulta el menú y el precio antes de reservar. Cada cita dura una hora y se paga en efectivo en la barbería.</p>
        </header>
        <div className="services-details">
        {visible.length ? <div className="service-list">
          {visible.map((service) => <article key={service.id} id={service.id} className="service-row">
            <div className="flex min-w-0 flex-wrap items-start gap-3">
              {service.imageUrl && <figure className="w-20 shrink-0 sm:w-24">
                <ServicePhoto url={service.imageUrl} alt={service.photoAlt ?? ""} className="aspect-[3/2] w-full object-cover">
                  {service.illustrative && <figcaption className="mt-1 text-[0.65rem] leading-tight text-muted">Foto ilustrativa</figcaption>}
                </ServicePhoto>
              </figure>}
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-lg font-bold">{service.name}</h3>
                {service.description && <p className="mt-1 break-words text-sm leading-relaxed text-muted">{service.description}</p>}
                <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-muted"><FiClock aria-hidden="true" /> {formatDuration(service.durationMinutes)}</p>
              </div>
            </div>
            <div className="flex flex-col items-end text-right">
              <p className="font-bold tabular-nums">{formatMXNFromCents(service.priceCents)}</p>
              {bookableIds.includes(service.id) && <Link href={"/reservar?servicio=" + encodeURIComponent(service.id)} className="text-link"
                aria-label={"Reservar " + service.name}>Reservar <FiArrowUpRight aria-hidden="true" /></Link>}
            </div>
          </article>)}
        </div> : <div className="services-empty">
          <p className="font-semibold">Consulta el menú vigente con la barbería.</p>
          <p className="mt-1 text-sm text-muted">Los precios y servicios se publicarán aquí cuando esté abierto el catálogo en línea.</p>
          <Link href="/contacto" className="text-link mt-1">Ver contacto <FiArrowUpRight aria-hidden="true" /></Link>
        </div>}
        <Link href="/servicios" className="btn-outline mt-5">Ver todos los servicios <FiArrowUpRight aria-hidden="true" /></Link>
        </div>
      </div>
    </Container>
  </section>;
}

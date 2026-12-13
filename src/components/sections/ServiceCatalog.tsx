import Link from "next/link";
import { FiArrowUpRight, FiClock, FiDollarSign } from "react-icons/fi";
import Container from "@/components/ui/Container";
import EditorialImage from "@/components/ui/EditorialImage";
import type { EditorialPhoto } from "@/data/editorialPhotos";
import { serviceCategories, serviceCategoryKey } from "@/lib/service-categories";
import type { Service } from "@/lib/types";
import ServiceCard from "./ServiceCard";

export default function ServiceCatalog({ services, bookableIds, photo, category }: {
  services: Service[]; bookableIds: string[]; photo: EditorialPhoto; category?: string;
}) {
  const categories = serviceCategories(services);
  const selectedKey = category ? serviceCategoryKey(category) : "";
  const selected = categories.find(({ key }) => key === selectedKey);
  const visible = selected ? services.filter((service) =>
    service.category && serviceCategoryKey(service.category) === selected.key) : services;
  const bookable = new Set(bookableIds);

  return <>
    <section className="service-intro" aria-labelledby="services-title">
      <Container>
        <div className="service-intro-layout">
          <div className="service-intro-copy">
            <h1 id="services-title">Servicios de barbería</h1>
            <p>Cortes, perfilado de barba y afeitado con navaja.</p>
          </div>
          <EditorialImage photo={photo} className="service-intro-photo" sizes="(min-width: 86rem) 38rem, (min-width: 36rem) 49vw, 92vw" preload />
        </div>
      </Container>
    </section>
    <section className="service-catalog" id="catalogo" aria-labelledby="catalogo-titulo">
      <Container>
        <header className="service-catalog-controls">
          <div className="service-catalog-heading">
            <h2 id="catalogo-titulo">{selected ? selected.label : "Menú de servicios"}</h2>
            {visible.length > 0 && <p>{visible.length} {visible.length === 1 ? "servicio" : "servicios"}</p>}
          </div>
          {categories.length > 1 && <nav className="service-categories" aria-label="Categorías de servicios">
            <Link href="/servicios" scroll={false} aria-current={!selected ? "true" : undefined}>Todos los servicios</Link>
            {categories.map(({ key, label }) => <Link key={key} href={{ pathname: "/servicios", query: { categoria: key } }}
              scroll={false} aria-current={selected?.key === key ? "true" : undefined}>{label}</Link>)}
          </nav>}
        </header>
        {visible.length ? <div className="service-catalog-grid">
          {visible.map((service) => <ServiceCard key={service.id} service={service} bookable={bookable.has(service.id)} />)}
        </div> : <div className="services-empty">
          <p className="font-semibold">Por el momento no hay servicios publicados.</p>
          <Link href="/contacto" className="text-link">Ver horario y contacto <FiArrowUpRight aria-hidden="true" /></Link>
        </div>}
      </Container>
    </section>
    <section className="service-visit" aria-labelledby="service-visit-title">
      <Container className="service-visit-layout">
        <h2 id="service-visit-title">Antes de tu cita</h2>
        <dl>
          <div><dt><FiClock aria-hidden="true" /> Una hora por cita</dt>
            <dd>El calendario te muestra los horarios disponibles para el servicio y el barbero que elijas.</dd></div>
          <div><dt><FiDollarSign aria-hidden="true" /> Pago en efectivo</dt>
            <dd>Pagas en la barbería el precio que viste al confirmar tu reserva.</dd></div>
        </dl>
      </Container>
    </section>
    <section className="service-reservation booking-callout" aria-labelledby="service-reservation-title">
      <Container>
        <h2 id="service-reservation-title">Agenda tu próxima visita</h2>
        <Link href={bookable.size ? "/calendario#agenda" : "/contacto"} className="btn-gold">
          {bookable.size ? "Ver horarios disponibles" : "Ver horario y contacto"} <FiArrowUpRight aria-hidden="true" />
        </Link>
      </Container>
    </section>
  </>;
}

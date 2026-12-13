import Link from "next/link";
import { FiArrowUpRight, FiClock, FiPlus, FiScissors } from "react-icons/fi";
import ServicePhoto from "@/components/ui/ServicePhoto";
import type { Service } from "@/lib/types";
import { formatDuration, formatMXNFromCents } from "@/lib/utils";

const imageSizes = "(min-width: 90rem) 19rem, (min-width: 86rem) 25rem, (min-width: 64rem) 30vw, (min-width: 37.5rem) 45vw, (min-width: 29rem) 8.5rem, 28vw";
const descriptionLimit = 145;

export default function ServiceCard({ service, bookable }: { service: Service; bookable: boolean }) {
  const description = service.description?.trim() ?? "";
  const details = service.details?.trim();
  const shortened = description.length > descriptionLimit;
  const prefix = description.slice(0, descriptionLimit);
  const lastSpace = prefix.lastIndexOf(" ");
  const preview = shortened ? (lastSpace > descriptionLimit / 2 ? prefix.slice(0, lastSpace) : prefix) + "…" : description;

  return <article className="service-card" id={service.id} aria-labelledby={service.id + "-name"}>
    <figure className="service-card-media">
      <ServicePhoto url={service.imageUrl} alt={service.photoAlt ?? ""} sizes={imageSizes}
        className="service-card-image" fallback={<FiScissors aria-hidden="true" className="service-card-placeholder" />}>
        {service.illustrative && <figcaption>Foto ilustrativa</figcaption>}
      </ServicePhoto>
    </figure>
    <div className="service-card-copy">
      <h3 id={service.id + "-name"}>{service.name}</h3>
      {preview && <p className={shortened ? "service-card-excerpt" : undefined}>{preview}</p>}
      {(shortened || details) && <details className="service-card-details">
        <summary>Qué incluye <FiPlus aria-hidden="true" /></summary>
        {shortened && <p>{description}</p>}
        {details && <p>{details}</p>}
      </details>}
    </div>
    <div className="service-card-footer">
      <div className="service-card-rate">
        <p className="service-card-price">{formatMXNFromCents(service.priceCents)} <span>MXN</span></p>
        <p className="service-card-duration"><FiClock aria-hidden="true" /> {formatDuration(service.durationMinutes)}</p>
      </div>
      {bookable
        ? <Link href={"/reservar?servicio=" + encodeURIComponent(service.id)} className="btn-primary service-card-book"
          aria-label={"Reservar " + service.name}>Reservar <FiArrowUpRight aria-hidden="true" /></Link>
        : <p className="service-card-unavailable">Sin reserva en línea</p>}
    </div>
  </article>;
}

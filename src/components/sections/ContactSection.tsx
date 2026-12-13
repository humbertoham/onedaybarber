import { FiArrowUpRight, FiMapPin } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import Container from "@/components/ui/Container";
import { LOCATION } from "@/lib/location";
import { getPublicContact } from "@/lib/public-contact";
import { BRAND } from "@/lib/constants";
import SocialLinks from "@/components/layout/SocialLinks";

export default async function ContactSection({ standalone = false }: { standalone?: boolean }) {
  const contact = await getPublicContact();
  const Heading = standalone ? "h1" : "h2";
  const HoursHeading = standalone ? "h2" : "h3";

  return (
    <section className="section border-t border-border bg-cream" aria-labelledby="titulo-ubicacion">
      <Container className="contact-commercial">
        <div className="min-w-0">
          <Heading id="titulo-ubicacion" className={standalone ? "page-title" : "section-title"}>{standalone ? "Ubicación y contacto" : "Visítanos en Chihuahua"}</Heading>
          <address className="mt-4 flex max-w-sm items-start gap-2.5 text-base leading-relaxed not-italic">
            <FiMapPin className="mt-1 shrink-0" aria-hidden="true" /><span>{contact.address}</span>
          </address>
          <a href={contact.mapUrl} target="_blank" rel="noreferrer" className="text-link mt-2">Cómo llegar <FiArrowUpRight aria-hidden="true" /></a>
          <div className="mt-5 border-y border-border py-5">
            <HoursHeading className="kicker text-muted">Horario de la barbería</HoursHeading>
            <dl className="mt-3 max-w-sm space-y-1.5 text-sm">
              {contact.schedule.map(({ first, last, hours }) => <div key={first} className="flex flex-wrap justify-between gap-x-3">
                <dt>{first}{last && " a " + last}</dt><dd className="text-muted tabular-nums">{hours}</dd>
              </div>)}
            </dl>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
            <a className="text-link" href={contact.whatsappHref}><FaWhatsapp aria-hidden="true" /> WhatsApp</a>
            <a className="text-link" href={contact.phoneHref}>{contact.phone}</a>
          </div>
          {standalone && <a className="text-link break-all" href={"mailto:" + contact.email}>{contact.email}</a>}
          <div className="mt-3"><SocialLinks contact={contact} /></div>
        </div>
        <figure>
          <iframe className="location-map" src={LOCATION.mapEmbed} width={600} height={450}
            title={"Ubicación de " + BRAND.name + " en Google Maps"} allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
          {contact.address !== LOCATION.address && <figcaption className="mt-2 text-sm text-muted">El mapa muestra {LOCATION.streetAddress}.</figcaption>}
        </figure>
      </Container>
    </section>
  );
}

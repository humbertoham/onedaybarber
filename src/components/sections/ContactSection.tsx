import Link from "next/link";
import {
  FiArrowRight,
  FiClock,
  FiInstagram,
  FiMapPin,
  FiPhone,
} from "react-icons/fi";
import { FaFacebookF, FaWhatsapp } from "react-icons/fa";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { CONTACT } from "@/lib/constants";

type ContactCardProps = {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
};

function ContactCard({ icon, label, value }: ContactCardProps) {
  return (
    <div className="rounded-3xl border border-stone-200/80 bg-white p-5 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.3)] transition hover:-translate-y-0.5 hover:shadow-[0_30px_60px_-32px_rgba(23,23,23,0.4)]">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-black shadow-[0_10px_22px_-12px_rgba(208,136,25,0.85)]">
        {icon}
      </span>
      <h3 className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
        {label}
      </h3>
      <div className="mt-1.5 text-sm font-semibold leading-6 text-neutral-800">{value}</div>
    </div>
  );
}

export function ContactSection() {
  return (
    <section className="section surface-cream">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <SectionHeading
              eyebrow="Contacto"
              title="Agenda, llega y ponte en manos del oficio."
              description="Escríbenos por WhatsApp o visítanos en Chihuahua."
            />
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <a href={CONTACT.whatsappHref} className="btn-whatsapp rounded-full px-6">
                <FaWhatsapp aria-hidden />
                Escribir por WhatsApp
              </a>
              <Link
                href="/reservar"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-stone-200 bg-white px-6 py-2.5 text-sm font-bold text-neutral-900 transition hover:border-brand hover:text-brand-dark"
              >
                Reservar cita
                <FiArrowRight aria-hidden />
              </Link>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <ContactCard
              icon={<FiMapPin aria-hidden />}
              label="Ubicación"
              value={
                <a href={CONTACT.mapUrl} target="_blank" rel="noreferrer" className="hover:text-brand-dark">
                  {CONTACT.address}, {CONTACT.cityRegion}
                </a>
              }
            />
            <ContactCard
              icon={<FiClock aria-hidden />}
              label="Horario"
              value={CONTACT.schedule}
            />
            <ContactCard
              icon={<FiPhone aria-hidden />}
              label="Teléfono"
              value={
                <a href={CONTACT.phoneHref} className="hover:text-brand-dark">
                  {CONTACT.phone}
                </a>
              }
            />
            <ContactCard
              icon={<FiInstagram aria-hidden />}
              label="Instagram"
              value={
                <a
                  href={CONTACT.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-brand-dark"
                >
                  @{CONTACT.instagramHandle}
                </a>
              }
            />
            <ContactCard
              icon={<FaFacebookF aria-hidden />}
              label="Facebook"
              value={
                <a
                  href={CONTACT.facebook}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-brand-dark"
                >
                  ONE DAY Barbería
                </a>
              }
            />
            <div className="min-h-72 rounded-3xl border border-dashed border-stone-300 bg-white p-5 md:col-span-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                Mapa
              </p>
              <h3 className="mt-1 font-display text-base font-bold text-neutral-900">
                {CONTACT.address}
              </h3>
              <div className="mt-4 grid h-52 place-items-center rounded-2xl bg-gradient-to-br from-cream to-stone-100 text-center text-sm text-neutral-500">
                <a href={CONTACT.mapUrl} target="_blank" rel="noreferrer" className="font-bold text-brand-dark hover:underline">
                  Abrir ubicación en Google Maps
                </a>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

export default ContactSection;

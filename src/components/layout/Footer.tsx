import Image from "next/image";
import Link from "next/link";
import { FiInstagram, FiMapPin, FiPhone, FiArrowUpRight } from "react-icons/fi";
import { FaFacebookF, FaWhatsapp } from "react-icons/fa";
import { navItems } from "@/data/navItems";
import { services } from "@/data/services";
import { BRAND, CONTACT } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="surface-dark relative border-t border-white/5 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand/50 to-transparent"
      />
      <div className="container-app py-14 md:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3">
              <Image
                src={BRAND.logoPath}
                alt="Logo de ONE DAY Barbería"
                width={56}
                height={56}
                className="rounded-2xl ring-1 ring-white/10"
              />
              <span className="grid">
                <span className="font-display text-sm font-bold uppercase tracking-[0.18em]">
                  {BRAND.name}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-light">
                  Barbería
                </span>
              </span>
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-7 text-white/70">
              Una barbería nacida de esfuerzo, fe y constancia. Corte, barba y
              trato humano para que cada visita se sienta bien hecha.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-brand-light">
              {BRAND.tagline}
            </p>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">
              Enlaces
            </h3>
            <ul className="mt-4 grid gap-2.5 text-sm text-white/80">
              {navItems.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="transition hover:text-brand-light">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/reservar" className="inline-flex items-center gap-1 font-bold text-brand-light">
                  Reservar cita <FiArrowUpRight aria-hidden />
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">
              Servicios
            </h3>
            <ul className="mt-4 grid gap-2.5 text-sm text-white/80">
              {services.slice(0, 5).map((service) => (
                <li key={service.id}>
                  <Link
                    href={`/servicios#${service.slug ?? service.id}`}
                    className="transition hover:text-brand-light"
                  >
                    {service.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">
              Contacto
            </h3>
            <ul className="mt-4 grid gap-3 text-sm text-white/80">
              <li>
                <a
                  href={CONTACT.whatsappHref}
                  className="inline-flex items-center gap-2 transition hover:text-emerald-300"
                >
                  <FaWhatsapp aria-hidden /> WhatsApp
                </a>
              </li>
              <li>
                <a
                  href={CONTACT.phoneHref}
                  className="inline-flex items-center gap-2 transition hover:text-brand-light"
                >
                  <FiPhone aria-hidden /> {CONTACT.phone}
                </a>
              </li>
              <li>
                <a
                  href={CONTACT.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-start gap-2 transition hover:text-brand-light"
                >
                  <FiMapPin className="mt-0.5 text-white/60" aria-hidden />
                  <span>
                    {CONTACT.address}, {CONTACT.cityRegion}
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={CONTACT.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 transition hover:text-brand-light"
                >
                  <FiInstagram aria-hidden /> @{CONTACT.instagramHandle}
                </a>
              </li>
              <li>
                <a
                  href={CONTACT.facebook}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 transition hover:text-brand-light"
                >
                  <FaFacebookF aria-hidden /> Facebook
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/50 md:flex-row">
          <p>© {new Date().getFullYear()} ONE DAY Barbería. Todos los derechos reservados.</p>
          <div className="flex gap-4">
            <Link href="/privacidad" className="hover:text-brand-light">Privacidad</Link>
            <Link href="/terminos" className="hover:text-brand-light">Términos</Link>
            <Link href="/politicas/cancelacion" className="hover:text-brand-light">Cancelaciones</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

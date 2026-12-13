import Link from "next/link";
import { navItems } from "@/data/navItems";
import { getPublicContact } from "@/lib/public-contact";
import BrandLink from "./BrandLink";
import SocialLinks from "./SocialLinks";

export default async function Footer() {
  const contact = await getPublicContact();
  return (
    <footer className="surface-dark">
      <div className="container-app pt-11 sm:pt-14">
        <div className="grid gap-9 pb-10 md:grid-cols-[.9fr_.65fr_1.15fr_1.05fr] md:gap-6">
          <div className="space-y-5">
            <BrandLink />
            <SocialLinks contact={contact} />
          </div>
          <nav aria-label="Navegación del pie de página">
            <h2 className="kicker text-white/70">Explora</h2>
            <ul className="mt-2 grid grid-cols-2 gap-x-3 md:grid-cols-1">
              {navItems.filter(({ href }) => href !== "/").map(({ href, label }) => (
                <li key={href}><Link href={href} className="inline-flex min-h-9 items-center text-sm hover:underline">{label}</Link></li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0">
            <h2 className="kicker text-white/70">Contacto</h2>
            <address className="mt-3 grid gap-2 text-sm leading-relaxed not-italic">
              <a href={contact.mapUrl} className="max-w-64 hover:underline">{contact.address}</a>
              <a href={contact.phoneHref} className="w-fit hover:underline">{contact.phone}</a>
              <a href={"mailto:" + contact.email} className="w-fit break-all hover:underline">{contact.email}</a>
            </address>
          </div>
          <div>
            <h2 className="kicker text-white/70">Horario</h2>
            <dl className="mt-3 grid gap-1.5 text-sm">
              {contact.schedule.map(({ first, last, hours }) => <div key={first} className="flex flex-wrap gap-x-2.5">
                <dt className="text-white/70">{first}{last && " a " + last}</dt><dd>{hours}</dd>
              </div>)}
            </dl>
          </div>
        </div>
        <div className="flex flex-col gap-3 border-t border-white/20 py-5 text-xs text-white/70 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {contact.name}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <Link className="hover:underline" href="/privacidad">Privacidad</Link>
            <Link className="hover:underline" href="/terminos">Términos</Link>
            <Link className="hover:underline" href="/politicas/cancelacion">Cancelaciones</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

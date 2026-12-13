import { FaFacebookF, FaInstagram, FaWhatsapp } from "react-icons/fa";
import type { PublicContact } from "@/lib/public-contact";

export default function SocialLinks({ contact }: { contact: PublicContact }) {
  const links = [
    { href: contact.instagram, title: "Instagram", Icon: FaInstagram },
    { href: contact.facebook, title: "Facebook", Icon: FaFacebookF },
    { href: contact.whatsappHref, title: "WhatsApp", Icon: FaWhatsapp },
  ];
  return <ul className="flex flex-wrap gap-2" aria-label="Redes sociales">
    {links.map(({ href, title, Icon }) => href && <li key={title}>
      <a href={href} target="_blank" rel="noreferrer" aria-label={title}
        className="grid size-11 place-items-center border border-current/30 text-lg transition-colors hover:bg-white/10">
        <Icon aria-hidden="true" />
      </a>
    </li>)}
  </ul>;
}

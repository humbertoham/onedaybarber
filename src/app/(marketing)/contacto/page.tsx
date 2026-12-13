import { publicMetadata } from "@/lib/site";
import ContactSection from "@/components/sections/ContactSection";

export const metadata = publicMetadata("/contacto", "Ubicación y contacto", "Encuentra ONE DAY Barbería en Av. H. Colegio Militar 9103, Dos de Junio, Chihuahua. Consulta el mapa, el horario y el contacto por WhatsApp.");

export default function ContactoPage() {
  return <ContactSection standalone />;
}

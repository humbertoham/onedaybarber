import Link from "next/link";
import { FiArrowDown, FiArrowUpRight, FiMapPin } from "react-icons/fi";
import type { EditorialPhoto } from "@/data/editorialPhotos";
import Container from "@/components/ui/Container";
import EditorialImage from "@/components/ui/EditorialImage";

export default function HeroSection({ photo }: { photo: EditorialPhoto }) {
  return <section className="commercial-hero">
    <Container className="commercial-hero-layout">
      <div className="commercial-hero-copy">
        <p className="hero-location"><FiMapPin aria-hidden="true" /> Dos de Junio, Chihuahua</p>
        <h1>Corte, barba<br className="hidden sm:block" /> y oficio.</h1>
        <p className="hero-description">En One Day Barbería puedes elegir a tu barbero, ver los horarios en línea y reservar una hora para tu próximo corte o arreglo de barba.</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="#agenda" className="btn-gold">Reservar cita <FiArrowDown aria-hidden="true" /></Link>
          <Link href="/servicios" className="text-link text-white">Explorar servicios <FiArrowUpRight aria-hidden="true" /></Link>
        </div>
      </div>
      <EditorialImage photo={photo} className="hero-photo" sizes="(max-width: 767px) 100vw, (max-width: 1440px) 54vw, 760px" preload />
    </Container>
  </section>;
}

import Link from "next/link";
import { FiArrowUpRight } from "react-icons/fi";
import type { EditorialPhoto } from "@/data/editorialPhotos";
import Container from "@/components/ui/Container";
import EditorialImage from "@/components/ui/EditorialImage";

export default function VisitExperience({ photo }: { photo: EditorialPhoto }) {
  return <section className="section visit-section" aria-labelledby="visit-title">
    <Container className="visit-layout">
      <div>
        <h2 id="visit-title" className="section-title">Así funciona tu visita</h2>
        <dl className="visit-steps">
          <div><dt>Elige tu cita</dt><dd>Consulta el servicio, selecciona a tu barbero o elige cualquier barbero disponible y toma el horario que te quede mejor.</dd></div>
          <div><dt>Trae una referencia</dt><dd>Si tienes un corte o un arreglo de barba en mente, muéstralo al inicio para explicar el largo y el contorno que buscas.</dd></div>
          <div><dt>Paga en la barbería</dt><dd>Tu cita dura una hora. El importe se muestra antes de confirmar y se paga en efectivo durante tu visita.</dd></div>
        </dl>
      </div>
      <EditorialImage photo={photo} className="visit-photo" sizes="(max-width: 767px) 94vw, 48vw" />
    </Container>
  </section>;
}

export function BookingCallout({ photo }: { photo: EditorialPhoto }) {
  return <section className="booking-callout" aria-labelledby="callout-title">
    <Container className="grid items-center gap-5 sm:grid-cols-[1fr_minmax(11rem,0.5fr)]">
      <div>
        <h2 id="callout-title" className="section-title">¿Qué día te queda bien?</h2>
        <p className="mt-2">Consulta el calendario y elige el horario de tu próxima cita.</p>
        <Link href="/calendario#agenda" className="btn-gold mt-4">Reservar cita <FiArrowUpRight aria-hidden="true" /></Link>
      </div>
      <EditorialImage photo={photo} className="aspect-[16/8] rounded-sm" sizes="(max-width: 639px) 94vw, 34vw" />
    </Container>
  </section>;
}

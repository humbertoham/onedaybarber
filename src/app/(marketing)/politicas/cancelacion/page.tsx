import Link from "next/link";
import Container from "@/components/ui/Container";
import { getSettings } from "@/lib/barbershop";
import { publicMetadata } from "@/lib/site";

export const metadata = publicMetadata("/politicas/cancelacion", "Política de cancelación", "Consulta los plazos y opciones para cancelar o reprogramar una cita en ONE DAY Barbería.");

export default async function Page() {
  const { cancellationHours, phone } = await getSettings();
  return <section className="section">
    <Container>
      <article className="max-w-2xl space-y-5">
        <h1 className="page-title">Política de cancelación</h1>
        <p>Usa el enlace de tu reservación para cancelar o reprogramar {cancellationHours === 0 ? "antes de que inicie tu cita" :
          "con al menos " + cancellationHours + " h de anticipación"}. La hora límite se indica en tu enlace.</p>
        <p>Si ya pasó la hora límite o registramos un pago, llama al <a href={"tel:" + phone.replace(/[^+\d]/g, "")} className="underline">{phone}</a>.</p>
        <p>Si no asistes y no cancelas, la barbería podrá aplicar una cuota de $100 MXN. Comunícate con la barbería para aclarar una inasistencia.</p>
        <Link href="/reservar" className="text-link">Reservar cita</Link>
      </article>
    </Container>
  </section>;
}

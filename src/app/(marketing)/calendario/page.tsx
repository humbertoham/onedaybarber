import { FiArrowDown } from "react-icons/fi";
import { resolveEditorialPhoto } from "@/data/editorialPhotos";
import HomeAvailability from "@/components/booking/HomeAvailability";
import BookingFaq from "@/components/sections/BookingFaq";
import Container from "@/components/ui/Container";
import EditorialImage from "@/components/ui/EditorialImage";
import { bookingCatalog, getBarbers, getServices } from "@/lib/catalog";
import { getPublicContact } from "@/lib/public-contact";
import { bookingWindow } from "@/lib/scheduling";
import { getSitePhotos } from "@/lib/site-photos";
import { publicMetadata } from "@/lib/site";

export const metadata = publicMetadata("/calendario", "Calendario de citas", "Consulta por día, semana o mes los horarios disponibles en ONE DAY Barbería. Elige servicio y barbero antes de reservar.");

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ barbero?: string | string[] }> }) {
  const [contact, services, barbers, photos, params] = await Promise.all([
    getPublicContact(), getServices(true), getBarbers(true), getSitePhotos(), searchParams,
  ]);
  const booking = bookingCatalog(services, barbers, contact.onlineBookingOpen);
  const preferred = booking.barbers.find(({ id }) => id === params.barbero)?.id;
  return <>
    <section className="calendar-hero">
      <Container className="calendar-hero-layout">
        <div>
          <h1 className="page-title">Encuentra tu próximo horario</h1>
          <p className="commercial-lead">Consulta el mes, la semana o un día en específico. Elige servicio y barbero para ver los horarios que puedes reservar.</p>
          <a href="#agenda" className="btn-gold mt-4">Consultar disponibilidad <FiArrowDown aria-hidden="true" /></a>
        </div>
        <EditorialImage photo={resolveEditorialPhoto("calendar", photos)} className="calendar-hero-photo" sizes="(max-width: 767px) 94vw, 44vw" preload />
      </Container>
    </section>
    <HomeAvailability extended initialBarber={preferred} {...bookingWindow(contact.bookingDays)} open={contact.onlineBookingOpen}
      services={booking.services.map(({ id, name, priceCents }) => ({ id, name, priceCents }))}
      barbers={booking.barbers.map(({ id, name, serviceIds }) => ({ id, name, serviceIds }))} />
    <section className="section bg-cream" aria-labelledby="calendar-hours">
      <Container className="calendar-hours">
        <div><h2 id="calendar-hours" className="section-title">Horario de atención</h2>
          <p className="commercial-lead">Los cierres y los horarios de cada barbero se reflejan en el calendario.</p></div>
        <dl className="calendar-hours-list">
          {contact.schedule.map(({ first, last, hours }) => <div key={first}><dt>{first}{last && " a " + last}</dt><dd>{hours}</dd></div>)}
        </dl>
      </Container>
    </section>
    <BookingFaq contact={contact} compact />
  </>;
}

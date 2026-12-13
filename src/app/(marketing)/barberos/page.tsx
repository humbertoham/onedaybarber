import { publicMetadata } from "@/lib/site";
import { bookingCatalog, getBarbers, getServices } from "@/lib/catalog";
import { getPublicContact } from "@/lib/public-contact";
import BarbersSection from "@/components/sections/BarbersSection";

export const metadata = publicMetadata("/barberos", "Barberos", "Conoce a los barberos de ONE DAY en Chihuahua, consulta sus especialidades y elige con quién reservar.");

export default async function BarberosPage() {
  const [barbers, services, contact] = await Promise.all([getBarbers(true), getServices(true), getPublicContact()]);
  const booking = bookingCatalog(services, barbers, contact.onlineBookingOpen);
  return <BarbersSection showAll barbers={barbers} bookableIds={booking.barbers.map(({ id }) => id)} />;
}

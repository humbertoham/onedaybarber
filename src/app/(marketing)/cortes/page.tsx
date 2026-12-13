import CutStyles from "@/components/sections/CutStyles";
import { BookingCallout } from "@/components/sections/VisitExperience";
import { publicMetadata } from "@/lib/site";
import { getSitePhotos } from "@/lib/site-photos";
import { resolveEditorialPhoto } from "@/data/editorialPhotos";
import { bookingCatalog, getBarbers, getHaircuts, getServices } from "@/lib/catalog";
import { getPublicContact } from "@/lib/public-contact";

export const metadata = publicMetadata("/cortes", "Ideas de cortes", "Encuentra ideas de corte en One Day Barbería. Consulta referencias de degradados, cortes clásicos y cabello con textura.");

export default async function HaircutsPage() {
  const [haircuts, photos, services, barbers, contact] = await Promise.all([
    getHaircuts(true), getSitePhotos(), getServices(true), getBarbers(true), getPublicContact(),
  ]);
  const booking = bookingCatalog(services, barbers, contact.onlineBookingOpen);
  return <><CutStyles standalone haircuts={haircuts} bookableIds={booking.services.map(({ id }) => id)} />
    <BookingCallout photo={resolveEditorialPhoto("booking-cta", photos)} /></>;
}

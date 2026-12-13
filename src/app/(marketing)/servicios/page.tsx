import { resolveEditorialPhoto } from "@/data/editorialPhotos";
import { bookingCatalog, getBarbers, getServices } from "@/lib/catalog";
import { getPublicContact } from "@/lib/public-contact";
import { publicMetadata } from "@/lib/site";
import { getSitePhotos } from "@/lib/site-photos";
import ServiceCatalog from "@/components/sections/ServiceCatalog";

export const metadata = publicMetadata("/servicios", "Servicios y precios", "Consulta los precios y la duración de los servicios de corte y barba en ONE DAY Barbería, Chihuahua.");

export default async function ServiciosPage({ searchParams }: { searchParams: Promise<{ categoria?: string | string[] }> }) {
  const [services, photos, barbers, contact, params] = await Promise.all([
    getServices(true), getSitePhotos(), getBarbers(true), getPublicContact(), searchParams,
  ]);
  const booking = bookingCatalog(services, barbers, contact.onlineBookingOpen);
  return <ServiceCatalog services={services} bookableIds={booking.services.map(({ id }) => id)}
    photo={resolveEditorialPhoto("services", photos)} category={typeof params.categoria === "string" ? params.categoria : undefined} />;
}

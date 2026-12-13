import { getPublicContact } from "@/lib/public-contact";
import { bookingCatalog, getBarbers, getHaircuts, getServices } from "@/lib/catalog";
import { isDemoEnvironment } from "@/lib/booking-publication";
import { getSitePhotos } from "@/lib/site-photos";
import { bookingWindow } from "@/lib/scheduling";
import { publicMetadata, siteDescription } from "@/lib/site";
import { editorialSlots, gallerySlots, resolveEditorialPhoto } from "@/data/editorialPhotos";
import HeroSection from "@/components/sections/HeroSection";
import HomeAvailability from "@/components/booking/HomeAvailability";
import ServicesSection from "@/components/sections/ServicesSection";
import AboutSection from "@/components/sections/AboutSection";
import BarbersSection from "@/components/sections/BarbersSection";
import ContactSection from "@/components/sections/ContactSection";
import BusinessStructuredData from "@/components/sections/BusinessStructuredData";
import CutStyles from "@/components/sections/CutStyles";
import Gallery from "@/components/sections/Gallery";
import BookingFaq from "@/components/sections/BookingFaq";
import VisitExperience, { BookingCallout } from "@/components/sections/VisitExperience";

export const metadata = publicMetadata("/", "Barbería en Chihuahua", siteDescription);

export default async function HomePage() {
  const [contact, services, barbers, photos, haircuts] = await Promise.all([
    getPublicContact(), getServices(true), getBarbers(true), getSitePhotos(), getHaircuts(true),
  ]);
  const booking = bookingCatalog(services, barbers, contact.onlineBookingOpen);
  const gallery = gallerySlots.filter((slot) => photos[slot]?.isVisible !== false).sort((a, b) =>
    (photos[a]?.displayOrder ?? editorialSlots.indexOf(a)) - (photos[b]?.displayOrder ?? editorialSlots.indexOf(b)));
  return <>
    {!isDemoEnvironment() && <BusinessStructuredData contact={contact} />}
    <HeroSection photo={resolveEditorialPhoto("hero", photos)} />
    <HomeAvailability {...bookingWindow(contact.bookingDays)} open={contact.onlineBookingOpen}
      services={booking.services.map(({ id, name, priceCents }) => ({ id, name, priceCents }))}
      barbers={booking.barbers.map(({ id, name, serviceIds }) => ({ id, name, serviceIds }))} />
    <ServicesSection services={services} bookableIds={booking.services.map(({ id }) => id)} photo={resolveEditorialPhoto("services", photos)} />
    <CutStyles haircuts={haircuts} />
    <AboutSection photo={resolveEditorialPhoto("story", photos)} />
    <BarbersSection barbers={barbers} bookableIds={booking.barbers.map(({ id }) => id)} />
    <Gallery photos={gallery.map((slot) => resolveEditorialPhoto(slot, photos))} />
    <VisitExperience photo={resolveEditorialPhoto("experience", photos)} />
    <BookingFaq contact={contact} />
    <ContactSection />
    <BookingCallout photo={resolveEditorialPhoto("booking-cta", photos)} />
  </>;
}

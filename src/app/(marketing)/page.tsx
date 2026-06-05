import HeroSection from "@/components/sections/HeroSection";
import ServicesSection from "@/components/sections/ServicesSection";
import BookingPreviewSection from "@/components/sections/BookingPreviewSection";
import AboutSection from "@/components/sections/AboutSection";
import ValuesSection from "@/components/sections/ValuesSection";
import BarbersSection from "@/components/sections/BarbersSection";
import TestimonialsSection from "@/components/sections/TestimonialsSection";
import ContactSection from "@/components/sections/ContactSection";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ServicesSection />
      <BookingPreviewSection />
      <AboutSection />
      <ValuesSection />
      <BarbersSection />
      <TestimonialsSection />
      <ContactSection />
    </>
  );
}

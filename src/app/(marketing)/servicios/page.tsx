import type { Metadata } from "next";
import ServicesSection from "@/components/sections/ServicesSection";
import BookingPreviewSection from "@/components/sections/BookingPreviewSection";

export const metadata: Metadata = {
  title: "Servicios | ONE DAY Barbería",
  description:
    "Explora cortes, barba, degradados y servicios premium de ONE DAY Barbería.",
};

export default function ServiciosPage() {
  return (
    <>
      <ServicesSection showAll />
      <BookingPreviewSection />
    </>
  );
}

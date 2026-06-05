import type { Metadata } from "next";
import BarbersSection from "@/components/sections/BarbersSection";
import BookingPreviewSection from "@/components/sections/BookingPreviewSection";

export const metadata: Metadata = {
  title: "Barberos | ONE DAY Barbería",
  description:
    "Conoce el equipo de ONE DAY Barbería y sus especialidades para futuras reservas.",
};

export default function BarberosPage() {
  return (
    <>
      <BarbersSection showAll />
      <BookingPreviewSection />
    </>
  );
}

import type { Metadata } from "next";
import ContactSection from "@/components/sections/ContactSection";

export const metadata: Metadata = {
  title: "Contacto | ONE DAY Barbería",
  description:
    "Ubicación, WhatsApp, horarios y contacto de ONE DAY Barbería.",
};

export default function ContactoPage() {
  return <ContactSection />;
}

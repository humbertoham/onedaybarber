import type { Metadata } from "next";
import BookingStepper from "@/components/booking/BookingStepper";

export const metadata: Metadata = {
  title: "Reservar cita | ONE DAY Barbería",
  description:
    "Inicia tu reserva en ONE DAY Barbería. Elige servicio, barbero, fecha, horario y datos de contacto.",
};

export default function ReservarPage() {
  return <BookingStepper />;
}

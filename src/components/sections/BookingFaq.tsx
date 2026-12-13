import Link from "next/link";
import { FiPlus } from "react-icons/fi";
import Container from "@/components/ui/Container";
import type { PublicContact } from "@/lib/public-contact";

export default function BookingFaq({ contact, compact = false }: { contact: PublicContact; compact?: boolean }) {
  const deadline = contact.cancellationHours === 0 ? "antes de que empiece tu cita" : "con al menos " + contact.cancellationHours + " horas de anticipación";
  const questions = [
    ["¿Cómo reservo una cita?", <span key="reserve">Consulta el <Link href="/calendario" className="underline">calendario</Link>, selecciona servicio, barbero, fecha y hora, y confirma con tu nombre y teléfono. Puedes reservar como invitado.</span>],
    ["¿Cuánto dura una cita y cómo pago?", "Cada cita dura una hora. El importe aparece antes de confirmar y se paga en efectivo en la barbería."],
    ["¿Puedo reservar con un barbero específico?", "Sí. Elige su nombre para ver únicamente sus horarios. También puedes buscar entre todos los barberos disponibles."],
    ["¿Cómo cambio o cancelo mi cita?", <span key="change">Usa el enlace privado de tu confirmación {deadline}. Si ya pasó el plazo, consulta la <Link href="/politicas/cancelacion" className="underline">política de cancelación</Link> o llama a la barbería.</span>],
    ["¿Dónde está la barbería?", <span key="location">{contact.address}. Consulta el <Link href="/contacto" className="underline">mapa y el horario de atención</Link> antes de salir.</span>],
  ] as const;
  return <section className="section faq-section" aria-labelledby="faq-title">
    <Container className="faq-layout">
      <div>
        <h2 id="faq-title" className="section-title">Preguntas frecuentes</h2>
        <p className="commercial-lead">Lo que conviene saber antes de reservar.</p>
      </div>
      <div className="faq-list">
        {questions.slice(0, compact ? 4 : 5).map(([question, answer]) => <details key={question}>
          <summary>{question}<FiPlus aria-hidden="true" /></summary>
          <p>{answer}</p>
        </details>)}
      </div>
    </Container>
  </section>;
}

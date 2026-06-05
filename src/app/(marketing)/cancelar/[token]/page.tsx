import Link from "next/link";
import type { Metadata } from "next";
import { FiAlertTriangle, FiInfo, FiShield } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import Container from "@/components/ui/Container";
import CancelAppointmentClient from "@/components/booking/CancelAppointmentClient";
import { CONTACT } from "@/lib/constants";
import { getCancellationPreview } from "@/lib/appointment-cancellation";
import type { Appointment } from "@/lib/types";

export const metadata: Metadata = {
  title: "Cancelar cita | ONE DAY Barbería",
  description: "Cancela tu cita de ONE DAY Barbería con un enlace seguro.",
};

type Props = {
  params: Promise<{ token: string }>;
};

const messages = {
  INVALID_CANCELLATION_TOKEN: "Este enlace de cancelación no es válido.",
  CANCELLATION_TOKEN_EXPIRED: "Este enlace de cancelación ya expiró o ya fue utilizado.",
  APPOINTMENT_NOT_CANCELLABLE: "Esta cita ya no se puede cancelar automáticamente.",
  APPOINTMENT_IN_PAST: "Esta cita ya pasó y no se puede cancelar desde el sitio.",
  CANCELLATION_DEADLINE_PASSED:
    "Tu cita está muy próxima y ya no se puede cancelar automáticamente. Por favor comunícate directamente con ONE DAY Barbería.",
};

export default async function CancelarCitaPage({ params }: Props) {
  const { token } = await params;
  const preview = await getCancellationPreview(token);
  const appointment =
    preview.ok
      ? ({
          ...preview.appointment,
          appointmentDate: preview.appointment.appointmentDate.toISOString(),
          cancelledAt: preview.appointment.cancelledAt?.toISOString() ?? null,
          cancellationDeadlineAt:
            preview.appointment.cancellationDeadlineAt?.toISOString() ?? null,
        } as Appointment)
      : null;

  return (
    <section className="section surface-cream relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] h-[28rem] w-[28rem] rounded-full bg-brand/10 blur-[140px]"
      />
      <Container className="relative">
        <div className="mx-auto max-w-3xl">
          <span className="kicker">
            <FiShield aria-hidden /> Cancelación segura
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold leading-[1.05] tracking-tight text-neutral-950 md:text-5xl">
            Cancelar cita
          </h1>
          <p className="mt-4 leading-7 text-neutral-600 md:text-lg">
            Puedes cancelar automáticamente antes del límite de anticipación.
            Si tu cita está muy próxima, escríbenos para revisar el caso.
          </p>

          <div className="mt-8">
            {preview.ok ? (
              <CancelAppointmentClient
                token={token}
                appointment={appointment!}
                paidOnline={preview.paidOnline}
              />
            ) : (
              <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.3)] sm:p-8">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-700 ring-1 ring-rose-200">
                  <FiAlertTriangle aria-hidden />
                </span>
                <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-neutral-950">
                  No podemos cancelar automáticamente
                </h2>
                <p className="mt-3 leading-7 text-neutral-600">
                  {messages[preview.code]}
                </p>
                {preview.appointment && (
                  <dl className="mt-5 grid gap-2 rounded-2xl border border-stone-100 bg-cream/40 p-4 text-sm leading-6 text-neutral-700">
                    <div className="flex justify-between gap-3">
                      <dt className="font-bold uppercase text-[11px] tracking-wide text-neutral-500">Servicio</dt>
                      <dd className="font-bold text-neutral-950">{preview.appointment.service.name}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="font-bold uppercase text-[11px] tracking-wide text-neutral-500">Barbero</dt>
                      <dd className="font-bold text-neutral-950">{preview.appointment.barber.name}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="font-bold uppercase text-[11px] tracking-wide text-neutral-500">Hora</dt>
                      <dd className="font-bold tabular-nums text-neutral-950">{preview.appointment.startTime}</dd>
                    </div>
                  </dl>
                )}
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Link href={CONTACT.whatsappHref} className="btn-whatsapp rounded-full px-6">
                    <FaWhatsapp aria-hidden />
                    Contactar por WhatsApp
                  </Link>
                  <Link href="/reservar" className="btn-outline rounded-full px-6">
                    Nueva reserva
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-brand/25 bg-gradient-to-br from-brand-soft/60 to-white p-5 text-sm leading-6 text-neutral-700">
            <FiInfo aria-hidden className="mt-0.5 shrink-0 text-brand-dark" />
            <p>
              Si pagaste en línea con Mercado Pago, la cancelación no genera
              reembolso automático. Administración revisará tu caso y se pondrá en
              contacto contigo si aplica.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}

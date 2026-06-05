import {
  FiCalendar,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiScissors,
  FiShield,
  FiUser,
} from "react-icons/fi";
import { BOOKING_POLICY_NOTE } from "@/lib/constants";
import type { Barber, BookingDraft, Service } from "@/lib/types";
import { formatDuration, formatMXNFromCents } from "@/lib/utils";

type BookingSummaryProps = {
  draft: BookingDraft;
  service?: Service;
  barber?: Barber;
};

type RowProps = {
  icon: React.ReactNode;
  label: string;
  value: string;
  pending?: boolean;
};

function Row({ icon, label, value, pending }: RowProps) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-stone-100 py-3 text-sm last:border-0">
      <dt className="inline-flex items-center gap-2 text-neutral-500">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-cream text-brand-dark">
          {icon}
        </span>
        {label}
      </dt>
      <dd
        className={
          pending
            ? "max-w-[12rem] text-right text-sm font-semibold text-neutral-400"
            : "max-w-[12rem] text-right font-display font-bold text-neutral-950"
        }
      >
        {value}
      </dd>
    </div>
  );
}

export function BookingSummary({ draft, service, barber }: BookingSummaryProps) {
  return (
    <aside className="sticky top-24 rounded-3xl border border-stone-200/80 bg-gradient-to-br from-white via-cream/30 to-white p-5 shadow-[0_22px_50px_-32px_rgba(23,23,23,0.4)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-neutral-950">Tu reserva</h2>
        <span className="kicker">Resumen</span>
      </div>
      <dl className="mt-4">
        <Row
          icon={<FiScissors aria-hidden />}
          label="Servicio"
          value={service?.name ?? "Por elegir"}
          pending={!service}
        />
        <Row
          icon={<FiUser aria-hidden />}
          label="Barbero"
          value={barber?.name ?? "Por elegir"}
          pending={!barber}
        />
        <Row
          icon={<FiCalendar aria-hidden />}
          label="Fecha"
          value={draft.date || "Por elegir"}
          pending={!draft.date}
        />
        <Row
          icon={<FiClock aria-hidden />}
          label="Hora"
          value={draft.time || "Por elegir"}
          pending={!draft.time}
        />
        <Row
          icon={<FiClock aria-hidden />}
          label="Duración"
          value={service ? formatDuration(service.durationMinutes) : "Pendiente"}
          pending={!service}
        />
        <Row
          icon={<FiDollarSign aria-hidden />}
          label="Precio"
          value={service ? formatMXNFromCents(service.priceCents) : "Pendiente"}
          pending={!service}
        />
      </dl>

      <div className="mt-5 rounded-2xl border border-stone-100 bg-white p-4">
        <div className="flex items-center gap-2">
          <FiCreditCard aria-hidden className="text-brand-dark" />
          <p className="text-sm font-bold text-neutral-950">Método de pago</p>
        </div>
        <p className="mt-2 text-sm leading-6 text-neutral-600">
          {draft.paymentMethod === "MERCADO_PAGO"
            ? "Pago en línea con Mercado Pago. La cita se confirma cuando el pago sea aprobado."
            : "Pagarás en barbería al finalizar tu servicio."}
        </p>
      </div>

      <div className="mt-3 rounded-2xl border border-stone-100 bg-white p-4">
        <div className="flex items-center gap-2">
          <FiShield aria-hidden className="text-brand-dark" />
          <p className="text-sm font-bold text-neutral-950">Política</p>
        </div>
        <p className="mt-2 text-sm leading-6 text-neutral-600">
          {draft.acceptedPolicy
            ? "Política aceptada."
            : "Acepta la política de cancelación/no-show antes de confirmar."}
        </p>
      </div>

      <p className="mt-5 rounded-2xl border border-brand/25 bg-gradient-to-br from-brand-soft/60 to-white p-4 text-xs leading-6 text-neutral-700">
        {BOOKING_POLICY_NOTE}
      </p>
    </aside>
  );
}

export default BookingSummary;

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import Container from "@/components/ui/Container";
import ServiceSelector from "./ServiceSelector";
import AvailabilityCalendar from "./AvailabilityCalendar";
import BarberSelector from "./BarberSelector";
import type { AvailabilitySlot, Barber, Service } from "@/lib/types";
import { ApiError, sendJson } from "@/lib/client-api";
import { cn, formatDuration, formatMXNFromCents } from "@/lib/utils";
import { CASH_METHOD, CASH_CONFIRMATION } from "@/lib/constants";
import { dateLabel } from "@/lib/display";
import { acceptsService } from "@/lib/booking-publication";
import type { EditorialPhoto } from "@/data/editorialPhotos";
import EditorialImage from "@/components/ui/EditorialImage";

const steps = ["Servicio", "Barbero", "Fecha y hora", "Tus datos", "Revisar"];
const pendingKey = "one-day-booking-request";

export default function BookingStepper({
  services, barbers, today, lastDate, cancellationHours, initialService, initialBarber, initialDate, initialTime, initialError, open, photo,
}: {
  services: Service[]; barbers: Barber[]; today: string; lastDate: string; cancellationHours: number; initialService?: Service;
  initialBarber?: Barber; initialDate?: string; initialTime?: AvailabilitySlot; initialError?: string;
  open: boolean; photo: EditorialPhoto;
}) {
  const router = useRouter();
  const [step, setStep] = useState(initialTime ? 3 : initialService && initialBarber ? 2 : 0);
  const [service, setService] = useState(initialService);
  const [barber, setBarber] = useState(initialBarber);
  const [date, setDate] = useState(initialDate ?? today);
  const [time, setTime] = useState(initialTime);
  const [slotRevision, reloadSlots] = useState(0);
  const [customer, setCustomer] = useState({ fullName: "", phone: "" });
  const [policy, setPolicy] = useState(false);
  const [website, setWebsite] = useState("");
  const [error, setError] = useState(initialError ?? "");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const request = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  function goto(next: number) {
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function clearTime() {
    setTime(undefined);
    reloadSlots((current) => current + 1);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (step < 4) {
      if (step === 3) {
        const digits = customer.phone.replace(/\D/g, "");
        if (!/^\+?[\d ().-]+$/.test(customer.phone.trim()) || digits.length < 10 || digits.length > 15) {
          setError("Escribe un teléfono válido de 10 a 15 dígitos.");
          return;
        }
      }
      goto(step + 1);
      return;
    }
    if (!service || !barber || !time || !policy || submitting.current) return;
    submitting.current = true;
    setBusy(true);

    try {
      try { request.current ??= sessionStorage.getItem(pendingKey); } catch {}
      request.current ??= crypto.randomUUID();
      try { sessionStorage.setItem(pendingKey, request.current); } catch {}
      const response = await sendJson<{ confirmationUrl: string }>("/api/appointments", "POST", {
        serviceId: service.id, barberId: barber.id, date, time: time.value,
        customer, acceptedPolicy: policy, website, requestKey: request.current,
      });
      router.replace(response.confirmationUrl);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo confirmar la cita.");
      if (failure instanceof ApiError && failure.code === "SLOT_UNAVAILABLE") {
        clearTime();
        goto(2);
      }
      if (failure instanceof ApiError && failure.code === "REQUEST_REUSED") {
        request.current = null;
        try { sessionStorage.removeItem(pendingKey); } catch {}
      }
      submitting.current = false;
      setBusy(false);
    }
  }

  const ready = [!!service, !!barber, !!time, customer.fullName.trim().length >= 2, policy][step];
  const eligible = service ? barbers.filter((candidate) => acceptsService(candidate, service.id)) : barbers;
  const summary = {
    Servicio: service?.name,
    Barbero: barber?.name,
    Fecha: time ? dateLabel(date) : undefined,
    Horario: time?.label,
    Duración: service ? formatDuration(service.durationMinutes) : undefined,
    Total: service ? formatMXNFromCents(service.priceCents) + " MXN" : undefined,
  };

  return (
    <section className="section booking-page">
      <Container>
        <div className="mx-auto max-w-5xl">
          <h1 className="page-title">Reserva tu cita</h1>
          <p className="mt-2 max-w-lg text-muted">Una hora por cita. Paga en efectivo en la barbería.</p>
          <ol aria-label="Pasos de la reservación" className="mb-4 mt-5 grid grid-cols-5 gap-1.5 sm:mb-6 sm:gap-3">
            {steps.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined}
              className={cn("min-w-0 border-t-2 py-2 text-xs font-semibold sm:text-sm", index <= step ? "border-black" : "border-border text-muted")}>
              <span className="sr-only sm:not-sr-only">{index + 1}. {label}</span>
            </li>)}
          </ol>

          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_15.5rem] md:gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <form onSubmit={submit} aria-busy={busy} className="min-w-0 border-t border-border bg-white px-3.5 pb-5 pt-4 sm:border sm:p-7">
              <p className="kicker mb-2 text-muted sm:hidden">Paso {step + 1} de {steps.length}</p>
              <h2 ref={heading} tabIndex={-1} className="mb-5 text-2xl font-bold">{steps[step]}</h2>
              {error && <p id="booking-error" role="alert" className="mb-5 border-l-2 border-danger bg-danger-soft p-3 text-sm text-danger">{error}</p>}
              {step === 0 && (services.length ? <ServiceSelector services={services} selectedServiceId={service?.id}
                onSelect={(value) => {
                  if (barber && !acceptsService(barber, value.id)) setBarber(undefined);
                  setService(value);
                  clearTime();
                }} /> : <p className="text-muted">{open ? "No hay servicios disponibles." : "La agenda en línea está cerrada por el momento."} <Link href="/contacto" className="font-semibold underline">Ver horario y contacto</Link>.</p>)}
              {step === 1 && (eligible.length ? <BarberSelector barbers={eligible} selectedBarberId={barber?.id}
                onSelect={(value) => { setBarber(value); clearTime(); }} /> : <p className="text-muted">No hay barberos disponibles. <Link href="/contacto" className="font-semibold underline">Contacta a la barbería</Link>.</p>)}
              {step === 2 && service && barber && <AvailabilityCalendar serviceId={service.id} barberId={barber.id}
                {...{ today, lastDate, date }} selectedTime={time} refreshKey={slotRevision} showDateInput
                onDateChange={(value) => { setDate(value); setTime(undefined); }} onTimeChange={setTime} />}
              {step === 3 && time && <p className="mb-4 text-sm text-muted md:hidden">
                {service?.name} con {barber?.name} · {dateLabel(date)} · {time.label}
              </p>}
              {step === 3 && <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-semibold">Nombre completo
                  <input className="input mt-2" autoComplete="name" required minLength={2} maxLength={100}
                    value={customer.fullName} onChange={(event) => setCustomer({ ...customer, fullName: event.target.value })} />
                </label>
                <label className="text-sm font-semibold">Teléfono
                  <input className="input mt-2" type="tel" autoComplete="tel" required maxLength={30}
                    aria-invalid={error ? true : undefined} aria-describedby={error ? "booking-error" : "phone-hint"}
                    value={customer.phone} onChange={(event) => { setError(""); setCustomer({ ...customer, phone: event.target.value }); }} />
                  <span id="phone-hint" className="mt-1 block text-xs font-normal text-muted">Lo usaremos para contactarte sobre tu cita.</span>
                </label>
              </div>}
              {step === 4 && service && barber && time && <div className="space-y-5">
                <dl className="grid gap-x-4 gap-y-3 border-y border-border py-4 sm:grid-cols-2">
                  {Object.entries({ ...summary, Cliente: customer.fullName, Teléfono: customer.phone }).map(([key, value]) => <div key={key}>
                    <dt className="text-xs font-semibold text-muted">{key}</dt><dd className="break-words">{value}</dd>
                  </div>)}
                </dl>
                <div className="bg-cream p-3.5 text-sm">
                  <p className="font-semibold">{CASH_METHOD}</p><p className="mt-1 text-muted">{CASH_CONFIRMATION}</p>
                </div>
                <label className="flex min-h-11 items-start gap-3 text-sm">
                  <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-black" checked={policy} onChange={(event) => setPolicy(event.target.checked)} required />
                  <span>Acepto la <Link className="font-semibold underline" href="/politicas/cancelacion" target="_blank" rel="noopener">política de cancelación</Link>.
                    Puedes cancelar en línea hasta {cancellationHours === 0 ? "el inicio de tu cita" : cancellationHours + " h antes de tu cita"}.</span>
                </label>
                <div className="hidden" aria-hidden="true"><label>Sitio web
                  <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
                </label></div>
              </div>}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                {step > 0 && <button type="button" className="btn-ghost px-2" disabled={busy} onClick={() => { setError(""); goto(step - 1); }}>
                  <FiArrowLeft aria-hidden="true" /> Volver
                </button>}
                <button className="btn-primary ml-auto" disabled={!ready || busy} type="submit">
                  {busy ? "Confirmando…" : step === 4 ? "Confirmar reservación" : "Continuar"}
                  {step < 4 && <FiArrowRight aria-hidden="true" />}
                </button>
              </div>
            </form>
            {step < 4 && <aside className="hidden border-t border-border bg-cream p-5 md:block" aria-label="Resumen de tu cita">
              <EditorialImage photo={photo} className="mb-4 aspect-[3/2]" sizes="280px" />
              <h2 className="text-lg font-semibold">Tu cita</h2>
              {service ? <dl className="mt-4 space-y-3">
                {Object.entries(summary).map(([label, value]) => value && <div key={label}>
                  <dt className="text-xs font-semibold text-muted">{label}</dt><dd className="break-words text-sm">{value}</dd>
                </div>)}
              </dl> : <p className="mt-3 text-sm text-muted">Elige un servicio para ver el precio de tu cita.</p>}
              <p className="mt-4 border-t border-border pt-3 text-sm font-semibold">Pago en efectivo</p>
            </aside>}
          </div>
        </div>
      </Container>
    </section>
  );
}

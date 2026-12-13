"use client";

import { useState } from "react";
import Link from "next/link";
import { FiArrowUpRight, FiCalendar } from "react-icons/fi";
import AvailabilityCalendar from "./AvailabilityCalendar";
import Container from "@/components/ui/Container";
import { dateLabel } from "@/lib/display";
import { formatMXNFromCents } from "@/lib/utils";
import type { AvailabilitySlot, Barber, BookingWindow, Service } from "@/lib/types";
import { acceptsService } from "@/lib/booking-publication";

type ServiceOption = Pick<Service, "id" | "name" | "priceCents">;
type BarberOption = Pick<Barber, "id" | "name" | "serviceIds">;

export default function HomeAvailability({ services, barbers, today, lastDate, open, extended = false, initialBarber = "" }: BookingWindow & {
  services: ServiceOption[];
  barbers: BarberOption[];
  open: boolean;
  extended?: boolean;
  initialBarber?: string;
}) {
  const preferred = barbers.find(({ id }) => id === initialBarber);
  const [serviceId, setServiceId] = useState((preferred && services.find(({ id }) => acceptsService(preferred, id)))?.id ?? services[0]?.id ?? "");
  const [barberId, setBarberId] = useState(initialBarber);
  const [date, setDate] = useState("");
  const [time, setTime] = useState<AvailabilitySlot>();
  const service = services.find(({ id }) => id === serviceId);
  const eligibleBarbers = barbers.filter((barber) => acceptsService(barber, serviceId));

  return <section id="agenda" className="agenda-section" aria-labelledby="agenda-title">
    <Container>
      <header className="agenda-heading">
        <div>
          <h2 id="agenda-title" className="section-title">{extended ? "Disponibilidad para reservar" : "Agenda tu cita"}</h2>
          <p className="mt-2 text-sm text-muted">Una hora por cita. Pago en efectivo en la barbería.</p>
        </div>
        {!extended && <Link className="text-link" href="/calendario">Ver calendario completo <FiArrowUpRight aria-hidden="true" /></Link>}
      </header>
      {service && barbers.length ? <div className="agenda-panel">
        <div className="agenda-filters">
          <label className="min-w-0 text-sm font-semibold">Servicio
            <select className="input mt-1" value={serviceId} onChange={(event) => {
              const next = event.target.value;
              setServiceId(next);
              if (!barbers.some((barber) => barber.id === barberId && acceptsService(barber, next))) setBarberId("");
              setTime(undefined);
            }}>
              {services.map(({ id, name, priceCents }) => <option key={id} value={id}>{name} · {formatMXNFromCents(priceCents)}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm font-semibold">Barbero
            <select className="input mt-1" value={barberId} onChange={(event) => { setBarberId(event.target.value); setTime(undefined); }}>
              <option value="">Cualquier barbero disponible</option>
              {eligibleBarbers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        </div>
        <AvailabilityCalendar serviceId={serviceId} barberId={barberId || undefined} {...{ today, lastDate, date, extended }}
          selectedTime={time} onDateChange={(value) => { setDate(value); setTime(undefined); }} onTimeChange={setTime}>
          {(slot) => {
            if (!slot) return null;
            const eligible = slot.barberIds.flatMap((id) => {
              const match = barbers.find((person) => person.id === id);
              return match ? [match] : [];
            });
            const barber = eligible.find(({ id }) => id === slot.barberId);
            if (!barber) return null;
            const query = new URLSearchParams({ servicio: serviceId, barbero: barber.id, fecha: date, hora: slot.value });
            return <div className="agenda-summary">
              <p className="font-semibold">{service.name} con {barber.name}</p>
              {eligible.length > 1 && <label className="mt-3 block text-sm font-semibold">Barbero para este horario
                <select className="input mt-1" value={slot.barberId}
                  onChange={(event) => setTime({ ...slot, barberId: event.target.value })}>
                  {eligible.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>}
              <p className="mt-2 text-sm text-muted">{dateLabel(date)} · {slot.label}</p>
              <p className="mt-1 text-sm">{formatMXNFromCents(service.priceCents)} MXN · 60 min · Pago en efectivo</p>
              <Link className="btn-primary mt-4" href={"/reservar?" + query.toString()} prefetch={false}>
                {extended ? "Reservar este horario" : "Continuar reservación"} <FiArrowUpRight aria-hidden="true" />
              </Link>
            </div>;
          }}
        </AvailabilityCalendar>
      </div> : <div className="agenda-empty">
        <FiCalendar aria-hidden="true" />
        <div>
          <h3 className="text-xl font-bold">{open ? "Sin servicios para reservar en línea" : "Agenda en línea cerrada"}</h3>
          <p className="mt-2 max-w-prose text-muted">{open ? "Consulta el horario de atención o comunícate con la barbería para conocer las opciones disponibles." : "Puedes consultar el horario de atención y los datos de contacto de la barbería."}</p>
          <Link href="/contacto" className="text-link mt-1">Horarios y contacto <FiArrowUpRight aria-hidden="true" /></Link>
        </div>
      </div>}
    </Container>
  </section>;
}

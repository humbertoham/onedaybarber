import Link from "next/link";
import { FiArrowRight, FiCalendar, FiCheck } from "react-icons/fi";
import Container from "@/components/ui/Container";
import BookingReceipt from "./BookingReceipt";
import RescheduleAppointmentClient from "./RescheduleAppointmentClient";
import CancelAppointmentClient from "./CancelAppointmentClient";
import { canCancel, getManagedAppointment } from "@/lib/appointment-cancellation";
import { formatMXNFromCents, getTodayInputValue } from "@/lib/utils";
import { dateLabel, dateTimeLabel, statusLabels } from "@/lib/display";
import { CASH_METHOD, CASH_CONFIRMATION } from "@/lib/constants";
import { addDays, dateKey } from "@/lib/scheduling";
import { canReschedule, getSettings } from "@/lib/barbershop";

export default async function ManageAppointment({ token, confirm }: { token: string; confirm?: boolean }) {
  const [managed, settings] = await Promise.all([getManagedAppointment(token), getSettings()]);
  const today = getTodayInputValue();
  const row = managed?.row;
  const confirmed = row?.status === "CONFIRMED";
  const cancelled = row?.status === "CANCELLED";

  return <section className="section">
    <Container>
      <article className="mx-auto max-w-2xl border-t border-border bg-white px-4 py-6 sm:border sm:p-8">
        {confirmed && confirm && <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-success"><FiCheck aria-hidden="true" /> Confirmada</p>}
        <h1 className="text-3xl font-bold sm:text-5xl">
          {row ? confirm ? "Tu reservación" : "Gestionar reservación" : "Enlace de reservación vencido o inválido"}
        </h1>
        {row && managed ? <>
          {confirm && <BookingReceipt />}
          {cancelled && <p role="status" className="mt-4 border-l-2 border-danger bg-danger-soft p-3 text-sm text-danger">Tu cita se canceló.</p>}
          <dl className="my-6 grid grid-cols-2 gap-x-4 gap-y-4 border-y border-border py-5">
            {Object.entries({
              Servicio: row.service.name, Barbero: row.barber.name,
              Fecha: dateLabel(dateKey(row.appointmentDate)),
              Horario: row.startTime + "–" + row.endTime,
              Cliente: row.customer.fullName,
              Total: formatMXNFromCents(row.priceCents) + " MXN",
              ...(!confirm || !confirmed ? { Estado: statusLabels[row.status] } : {}),
            }).map(([label, value]) => <div key={label} className="min-w-0">
              <dt className="text-xs font-semibold text-muted">{label}</dt><dd className="break-words">{value}</dd>
            </div>)}
            <div className="col-span-2 min-w-0">
              <dt className="text-xs font-semibold text-muted">Referencia</dt>
              <dd className="break-all text-sm">{row.id}</dd>
            </div>
          </dl>
          {row.paymentMethod === "CASH" && !cancelled && <div className="mb-5 bg-cream p-3.5 text-sm">
            <p className="font-semibold">{CASH_METHOD}</p>
            {confirmed && row.paymentStatus === "UNPAID" && <p className="mt-1 text-muted">{CASH_CONFIRMATION}</p>}
          </div>}
          {confirmed && <p className="mb-4 text-sm text-muted">Guarda este enlace privado para gestionar tu cita.</p>}
          {confirmed && <div className="flex flex-wrap gap-3">
            <a href={"/api/appointments/calendar/" + token} className="btn-outline"><FiCalendar aria-hidden="true" /> Descargar cita (.ics)</a>
            {confirm && <Link href={"/cancelar/" + token} className="btn-outline">Gestionar cita <FiArrowRight aria-hidden="true" /></Link>}
          </div>}
          {!confirm && canReschedule(row) && <RescheduleAppointmentClient token={token} originalDate={dateKey(row.appointmentDate)} originalTime={row.startTime} today={today}
            lastDate={addDays(today, settings.bookingDays)} />}
          {!confirm && !cancelled && (canCancel(row) ? <CancelAppointmentClient token={token} deadline={dateTimeLabel(managed.deadline)} /> :
            <p className="mt-4 text-sm">Para consultar cambios, llama al <a href={"tel:" + settings.phone.replace(/[^+\d]/g, "")} className="underline">{settings.phone}</a>.</p>)}
        </> : <p className="mt-4 text-muted">Si tienes una cita y necesitas consultarla, <Link href="/contacto" className="underline">contacta a la barbería</Link>.</p>}
        <Link className="text-link mt-5" href="/reservar">Nueva reservación <FiArrowRight aria-hidden="true" /></Link>
      </article>
    </Container>
  </section>;
}

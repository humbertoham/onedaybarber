import { z } from "zod";
import BookingStepper from "@/components/booking/BookingStepper";
import { getAvailableSlots, getSettings } from "@/lib/barbershop";
import { bookingCatalog, getBarbers, getServices } from "@/lib/catalog";
import { acceptsService, onlineBookingOpen } from "@/lib/booking-publication";
import { resolveEditorialPhoto } from "@/data/editorialPhotos";
import { getSitePhotos } from "@/lib/site-photos";
import { bookingWindow, dateSchema, hourSchema, idSchema } from "@/lib/scheduling";
import { publicMetadata } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/reservar", "Reservar cita", "Elige servicio, barbero y horario disponible en ONE DAY Barbería. Reserva una cita de una hora y paga en efectivo al llegar.");

const selectionSchema = z.object({ servicio: idSchema, barbero: idSchema, fecha: dateSchema, hora: hourSchema });
type SearchParams = Record<string, string | string[] | undefined>;

export default async function ReservarPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [settings, staff, catalog, photos, params] = await Promise.all([
    getSettings(), getBarbers(true), getServices(true), getSitePhotos(), searchParams,
  ]);
  const open = onlineBookingOpen(settings);
  const { barbers, services } = bookingCatalog(catalog, staff, open);
  const window = bookingWindow(settings.bookingDays);
  const service = services.find(({ id }) => id === params.servicio);
  const selection = selectionSchema.safeParse(params);
  const requested = selection.data;
  const barber = service && barbers.find((candidate) => candidate.id === params.barbero && acceptsService(candidate, service.id));
  const date = requested && requested.fecha >= window.today && requested.fecha <= window.lastDate ? requested.fecha : undefined;
  const slot = requested && service && barber && date
    ? (await getAvailableSlots({ serviceId: service.id, barberId: barber.id, date })).find(({ value }) => value === requested.hora)
    : undefined;
  const initialTime = slot && barber ? { ...slot, barberId: barber.id, barberIds: [barber.id] } : undefined;
  const initialError = open && requested && !initialTime
    ? "Ese horario ya no está disponible. Elige otro horario." : undefined;

  return <BookingStepper key={[params.servicio, params.barbero, params.fecha, params.hora].join("/")} {...{ barbers, services, initialTime, initialError, open }}
    {...window} initialService={service} initialBarber={barber} initialDate={barber ? date : undefined}
    cancellationHours={settings.cancellationHours} photo={resolveEditorialPhoto("book-visit", photos)} />;
}

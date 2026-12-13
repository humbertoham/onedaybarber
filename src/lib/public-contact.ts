import { cache } from "react";
import { CONTACT } from "@/lib/constants";
import { getSettings } from "@/lib/barbershop";
import { displayBusinessAddress } from "@/lib/location";
import { onlineBookingOpen } from "@/lib/booking-publication";

export const BUSINESS_DAYS = [
  { day: 1, label: "Lunes", schema: "Monday" },
  { day: 2, label: "Martes", schema: "Tuesday" },
  { day: 3, label: "Miércoles", schema: "Wednesday" },
  { day: 4, label: "Jueves", schema: "Thursday" },
  { day: 5, label: "Viernes", schema: "Friday" },
  { day: 6, label: "Sábado", schema: "Saturday" },
  { day: 0, label: "Domingo", schema: "Sunday" },
];

function international(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 ? "52" + digits : digits;
}

export const getPublicContact = cache(async () => {
  const settings = await getSettings();
  const { name, phone, weeklyHours, whatsappNumber, instagramUrl, facebookUrl } = settings;
  const address = displayBusinessAddress(settings.address);
  const schedule: { first: string; last: string; hours: string }[] = [];
  let previous: typeof schedule[number] | undefined;
  for (const { day, label } of BUSINESS_DAYS) {
    const hours = weeklyHours.filter((range) => range.day === day)
      .map(({ start, end }) => start + "–" + end).join(", ") || "Cerrado";
    if (previous?.hours === hours) {
      previous.last = label.toLowerCase();
    } else {
      previous = { first: label, last: "", hours };
      schedule.push(previous);
    }
  }

  return {
    name, phone, address, schedule, weeklyHours, bookingDays: settings.bookingDays, cancellationHours: settings.cancellationHours,
    onlineBookingOpen: onlineBookingOpen(settings), email: CONTACT.email,
    phoneHref: "tel:+" + international(phone),
    whatsappHref: "https://wa.me/" + international(whatsappNumber ?? phone),
    instagram: instagramUrl,
    facebook: facebookUrl,
    mapUrl: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(address),
  };
});

export type PublicContact = Awaited<ReturnType<typeof getPublicContact>>;

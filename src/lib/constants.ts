export const BRAND = {
  name: "ONE DAY Barbería",
  shortName: "ONE DAY",
  tagline: "Disciplina, fe y constancia. ONE DAY.",
  logoPath: "/images/logo.png",
};

export const BUSINESS_TIME_ZONE = "America/Mexico_City";

export const BUSINESS_HOURS = {
  openTime: "11:00",
  closeTime: "20:00",
  openMinutes: 11 * 60,
  closeMinutes: 20 * 60,
  scheduleLabel:
    "Lunes a sábado de 11:00 a.m. a 8:00 p.m. Domingo cerrado",
};

export const CONTACT = {
  phone: "614 443 4347",
  phoneHref: "tel:+526144434347",
  whatsapp: "614 443 4347",
  whatsappHref:
    "https://wa.me/5216144434347?text=Hola%20ONE%20DAY%2C%20quiero%20reservar%20una%20cita.",
  email: "hola@onedaybarberia.mx",
  address: "Av. Heróico Colegio Militar #9103",
  cityRegion: "Chihuahua, Mexico",
  instagramHandle: "onedaybarberia",
  instagram:
    "https://www.instagram.com/onedaybarberia?igsh=bmlkZ3hxNTBueWhi&utm_source=qr",
  facebook: "https://www.facebook.com/share/1CxLhjCfgf/?mibextid=wwXIfr",
  mapUrl:
    "https://www.google.com/maps/search/?api=1&query=Av.%20Her%C3%B3ico%20Colegio%20Militar%20%239103%2C%20Chihuahua%2C%20Mexico",
  schedule: BUSINESS_HOURS.scheduleLabel,
};

export const BOOKING_POLICY_NOTE =
  "Para respetar el tiempo de nuestros barberos y clientes, cancela con anticipación. Si no asistes y no cancelas, ONE DAY Barbería podrá aplicar una cuota de $100 MXN o bloquear temporalmente nuevas reservas hasta aclarar la situación.";

export const MOCK_TIME_SLOTS = [
  { id: "slot-1100", label: "11:00 AM", value: "11:00", isAvailable: true },
  { id: "slot-1230", label: "12:30 PM", value: "12:30", isAvailable: true },
  { id: "slot-1300", label: "1:00 PM", value: "13:00", isAvailable: false },
  { id: "slot-1500", label: "3:00 PM", value: "15:00", isAvailable: true },
  { id: "slot-1630", label: "4:30 PM", value: "16:30", isAvailable: true },
  { id: "slot-1800", label: "6:00 PM", value: "18:00", isAvailable: true },
];

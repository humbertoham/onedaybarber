export type ServiceIcon = "scissors" | "fade" | "beard" | "razor" | "spark" | "crown";

export type Service = {
  id: string;
  slug?: string;
  name: string;
  description?: string | null;
  details?: string | null;
  category?: string | null;
  durationMinutes: number;
  priceCents: number;
  displayOrder?: number;
  imageUrl?: string | null;
  photoAlt?: string | null;
  illustrative?: boolean;
  icon?: ServiceIcon;
  featured?: boolean;
  isActive: boolean;
  isBookable?: boolean;
  isDemo?: boolean;
};

export type Barber = {
  id: string;
  name: string;
  bio: string | null;
  specialties: string[];
  isActive: boolean;
  isBookable?: boolean;
  isDemo?: boolean;
  displayOrder?: number;
  serviceIds?: string[] | null;
  imageUrl: string | null;
};

export type HaircutStyle = Awaited<ReturnType<typeof import("./catalog").getHaircuts>>[number];

export type TimeSlot = { id: string; label: string; value: string; isAvailable: boolean };
export type AvailabilityStatus = "available" | "full" | "closed" | "unavailable";
export type AvailabilityDay = { date: string; status: AvailabilityStatus; count: number };
export type AvailabilitySlot = TimeSlot & { barberId: string; barberIds: string[] };
export type BookingWindow = { today: string; lastDate: string };
export type AvailabilityMonth = BookingWindow & { days: AvailabilityDay[] };
export type AvailabilityTimes = BookingWindow & { status: AvailabilityStatus; slots: AvailabilitySlot[] };
export type NavItem = { href: string; label: string };
export type Appointment = ReturnType<typeof import("./barbershop").adminAppointment>;
export type PublicAppointment = ReturnType<typeof import("./barbershop").publicAppointment>;

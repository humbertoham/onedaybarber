export type ServiceIcon =
  | "scissors"
  | "fade"
  | "beard"
  | "razor"
  | "spark"
  | "crown";

export type Service = {
  id: string;
  slug?: string;
  name: string;
  description?: string | null;
  durationMinutes: number;
  priceCents: number;
  icon?: ServiceIcon;
  isActive: boolean;
  featured?: boolean;
};

export type Barber = {
  id: string;
  slug?: string;
  name: string;
  role?: string;
  bio?: string | null;
  specialties: string[];
  isActive: boolean;
  acceptsBookings?: boolean;
};

export type TimeSlot = {
  id: string;
  label: string;
  value: string;
  endTime?: string;
  isAvailable: boolean;
};

export type CustomerInfo = {
  fullName: string;
  phone: string;
  email?: string;
  notes?: string;
};

export type PaymentMethod = "CASH" | "MERCADO_PAGO";

export type PaymentStatus =
  | "UNPAID"
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "EXPIRED"
  | "REFUNDED";

export type AppointmentStatus =
  | "PENDING"
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export type CustomerPenaltyType = "NO_SHOW_FEE" | "BOOKING_LOCK";

export type CustomerPenaltyStatus = "PENDING" | "WAIVED" | "PAID";

export type BookingDraft = {
  serviceId?: string;
  barberId?: string;
  date?: string;
  time?: string;
  paymentMethod: PaymentMethod;
  acceptedPolicy?: boolean;
  customer: CustomerInfo;
};

export type CustomerPenalty = {
  id: string;
  customerId: string;
  appointmentId?: string | null;
  type: CustomerPenaltyType;
  amountCents: number;
  status: CustomerPenaltyStatus;
  reason?: string | null;
  resolutionNote?: string | null;
  resolvedByUserId?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
  customer?: {
    id: string;
    fullName: string;
    phone: string;
    email?: string | null;
  };
  appointment?: {
    id: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    service?: Service;
    barber?: Barber;
  } | null;
};

export type Appointment = {
  id: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  notes?: string | null;
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  cancelledBy?: string | null;
  cancellationDeadlineAt?: string | null;
  cancellationToken?: string;
  cancellationUrl?: string;
  hasCancellationToken?: boolean;
  noShowFeeCents: number;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    email?: string | null;
    penalties?: CustomerPenalty[];
  };
  barber: Barber;
  service: Service;
  penalties?: CustomerPenalty[];
};

export type AdminAuditLog = {
  id: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
};

export type BlockedSlot = {
  id: string;
  barberId: string;
  blockDate: string;
  startTime: string;
  endTime: string;
  reason?: string | null;
  barber?: Barber;
};

export type NavItem = {
  href: string;
  label: string;
};

export type AdminStat = {
  label: string;
  value: string;
  helper: string;
};

export type UserRole = "USER" | "ADMIN" | "SUPER_ADMIN";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  isActive: boolean;
  bookingBlocked?: boolean;
  createdAt: string;
  updatedAt?: string;
};

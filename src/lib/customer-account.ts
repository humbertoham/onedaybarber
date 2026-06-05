import {
  AppointmentStatus,
  CustomerPenaltyStatus,
  Prisma,
  type Role,
} from "@prisma/client";
import {
  buildCustomerIdentityWhere,
  normalizeEmail,
  normalizePhone,
} from "@/lib/customer-identity";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

type UserProfileInput = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
};

type CustomerProfileInput = {
  fullName?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
};

const customerAppointmentInclude = {
  customer: {
    include: {
      penalties: {
        where: { status: CustomerPenaltyStatus.PENDING },
        orderBy: { createdAt: "desc" as const },
      },
    },
  },
  barber: true,
  service: true,
  penalties: {
    where: { status: CustomerPenaltyStatus.PENDING },
    orderBy: { createdAt: "desc" as const },
  },
  cancellationTokens: {
    select: { id: true, expiresAt: true, usedAt: true },
    orderBy: { createdAt: "desc" as const },
    take: 3,
  },
} satisfies Prisma.AppointmentInclude;

export type CustomerAccountUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  customerId: string | null;
};

export type CustomerAppointment = Prisma.AppointmentGetPayload<{
  include: typeof customerAppointmentInclude;
}> & {
  hasCancellationToken: boolean;
};

function cleanDisplayPhone(value: string | null | undefined) {
  return String(value ?? "").trim();
}

function cleanName(value: string | null | undefined, fallback: string) {
  const trimmed = String(value ?? "").trim().replace(/\s+/g, " ");
  return trimmed || fallback.trim();
}

export async function linkUserToCustomerProfile(
  db: DbClient,
  user: UserProfileInput,
  input: CustomerProfileInput = {}
) {
  const fullName = cleanName(input.fullName, user.name);
  const displayPhone = cleanDisplayPhone(input.phone ?? user.phone);
  const normalizedPhone = normalizePhone(displayPhone);
  const normalizedEmail = normalizeEmail(input.email ?? user.email);

  if (!displayPhone || !normalizedPhone) {
    throw new Error("CUSTOMER_PHONE_REQUIRED");
  }

  const data = {
    userId: user.id,
    fullName,
    phone: displayPhone,
    normalizedPhone,
    email: normalizedEmail,
    normalizedEmail,
    notes: input.notes?.trim() || undefined,
  };

  const linked = await db.customer.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });

  if (linked) {
    return db.customer.update({
      where: { id: linked.id },
      data,
    });
  }

  const identityWhere = buildCustomerIdentityWhere({
    phone: normalizedPhone || displayPhone,
    email: normalizedEmail,
  });

  const existing = identityWhere.length
    ? await db.customer.findFirst({
        where: {
          userId: null,
          OR: identityWhere,
        },
        select: { id: true },
      })
    : null;

  if (existing) {
    return db.customer.update({
      where: { id: existing.id },
      data,
    });
  }

  return db.customer.create({ data });
}

export async function getCustomerAccountUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      customerProfile: { select: { id: true } },
    },
  });

  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    customerId: user.customerProfile?.id ?? null,
  } satisfies CustomerAccountUser;
}

export async function getCustomerAppointmentsForUser(userId: string) {
  const account = await getCustomerAccountUser(userId);
  if (!account?.isActive) {
    return { account, appointments: [] as CustomerAppointment[] };
  }

  if (!account.customerId) {
    return { account, appointments: [] as CustomerAppointment[] };
  }

  const appointments = await prisma.appointment.findMany({
    where: { customerId: account.customerId },
    include: customerAppointmentInclude,
    orderBy: [{ appointmentDate: "desc" }, { startTime: "desc" }],
    take: 100,
  });

  const now = new Date();
  return {
    account,
    appointments: appointments.map((appointment) => ({
      ...appointment,
      hasCancellationToken: appointment.cancellationTokens.some(
        (token) => !token.usedAt && token.expiresAt > now
      ),
    })),
  };
}

export async function assertAppointmentBelongsToUser(
  appointmentId: string,
  userId: string
) {
  const account = await getCustomerAccountUser(userId);
  if (!account?.isActive || !account.customerId) return null;

  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      customerId: true,
      status: true,
      appointmentDate: true,
      startTime: true,
    },
  });

  if (!appointment || appointment.customerId !== account.customerId) return null;
  return appointment;
}

export function isCustomerAppointmentCancellable(status: AppointmentStatus | string) {
  return (
    status === AppointmentStatus.PENDING ||
    status === AppointmentStatus.PENDING_PAYMENT ||
    status === AppointmentStatus.CONFIRMED
  );
}

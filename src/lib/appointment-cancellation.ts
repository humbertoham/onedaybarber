import {
  AppointmentPaymentMethod,
  AppointmentPaymentStatus,
  AppointmentStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  generateCancellationToken,
  getAppointmentStartDate,
  getSelfCancellationDeadline,
  hashCancellationToken,
} from "@/lib/appointment-tokens";

type DbClient = Prisma.TransactionClient | typeof prisma;

const CANCELLABLE_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.PENDING_PAYMENT,
  AppointmentStatus.CONFIRMED,
];

const cancellationInclude = {
  appointment: {
    include: {
      customer: true,
      barber: true,
      service: true,
      payments: {
        orderBy: { createdAt: "desc" as const },
        take: 3,
      },
    },
  },
} satisfies Prisma.AppointmentCancellationTokenInclude;

type CancellationTokenWithAppointment =
  Prisma.AppointmentCancellationTokenGetPayload<{
    include: typeof cancellationInclude;
  }>;

export class AppointmentCancellationError extends Error {
  constructor(
    public code:
      | "INVALID_CANCELLATION_TOKEN"
      | "CANCELLATION_TOKEN_EXPIRED"
      | "APPOINTMENT_NOT_CANCELLABLE"
      | "APPOINTMENT_IN_PAST"
      | "CANCELLATION_DEADLINE_PASSED",
    message: string = code
  ) {
    super(message);
  }
}

export type CancellationPreview =
  | {
      ok: true;
      token: string;
      appointment: Prisma.AppointmentGetPayload<{
        include: {
          customer: true;
          barber: true;
          service: true;
          payments: true;
        };
      }>;
      deadline: Date;
      paidOnline: boolean;
    }
  | {
      ok: false;
      code: AppointmentCancellationError["code"];
      appointment?: Prisma.AppointmentGetPayload<{
        include: {
          customer: true;
          barber: true;
          service: true;
          payments: true;
        };
      }>;
      deadline?: Date;
    };

export function buildCancellationUrl(baseUrl: string, token: string) {
  return `${baseUrl.replace(/\/$/, "")}/cancelar/${encodeURIComponent(token)}`;
}

export async function createCancellationTokenRecord(
  db: DbClient,
  appointment: {
    id: string;
    appointmentDate: Date;
    startTime: string;
  }
) {
  const token = generateCancellationToken();
  const appointmentStart = getAppointmentStartDate(
    appointment.appointmentDate,
    appointment.startTime
  );

  await db.appointmentCancellationToken.create({
    data: {
      appointmentId: appointment.id,
      tokenHash: hashCancellationToken(token),
      expiresAt: appointmentStart,
    },
  });

  return token;
}

export async function createCancellationLinkForAppointment(
  appointmentId: string,
  baseUrl: string
) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      appointmentDate: true,
      startTime: true,
      status: true,
    },
  });

  if (!appointment || !CANCELLABLE_STATUSES.includes(appointment.status)) {
    throw new AppointmentCancellationError("APPOINTMENT_NOT_CANCELLABLE");
  }

  const token = await prisma.$transaction(async (tx) => {
    // Raw tokens are never stored. When an admin needs a fresh manual
    // WhatsApp link, rotate old active links so only one link remains valid.
    await tx.appointmentCancellationToken.updateMany({
      where: {
        appointmentId,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { usedAt: new Date() },
    });
    return createCancellationTokenRecord(tx, appointment);
  });

  return {
    token,
    url: buildCancellationUrl(baseUrl, token),
  };
}

function getDeadline(appointment: {
  appointmentDate: Date;
  startTime: string;
  cancellationDeadlineAt: Date | null;
}) {
  return (
    appointment.cancellationDeadlineAt ??
    getSelfCancellationDeadline(appointment.appointmentDate, appointment.startTime)
  );
}

function evaluateCancellation(
  tokenRecord: CancellationTokenWithAppointment,
  now = new Date()
): CancellationPreview {
  if (tokenRecord.usedAt || tokenRecord.expiresAt <= now) {
    return {
      ok: false,
      code: "CANCELLATION_TOKEN_EXPIRED",
      appointment: tokenRecord.appointment,
    };
  }

  const appointment = tokenRecord.appointment;
  const appointmentStart = getAppointmentStartDate(
    appointment.appointmentDate,
    appointment.startTime
  );
  const deadline = getDeadline(appointment);

  if (!CANCELLABLE_STATUSES.includes(appointment.status)) {
    return {
      ok: false,
      code: "APPOINTMENT_NOT_CANCELLABLE",
      appointment,
      deadline,
    };
  }

  if (appointmentStart <= now) {
    return {
      ok: false,
      code: "APPOINTMENT_IN_PAST",
      appointment,
      deadline,
    };
  }

  if (deadline <= now) {
    return {
      ok: false,
      code: "CANCELLATION_DEADLINE_PASSED",
      appointment,
      deadline,
    };
  }

  return {
    ok: true,
    token: tokenRecord.tokenHash,
    appointment,
    deadline,
    paidOnline:
      appointment.paymentMethod === AppointmentPaymentMethod.MERCADO_PAGO &&
      appointment.paymentStatus === AppointmentPaymentStatus.PAID,
  };
}

export async function getCancellationPreview(token: string): Promise<CancellationPreview> {
  const tokenHash = hashCancellationToken(token);
  const tokenRecord = await prisma.appointmentCancellationToken.findUnique({
    where: { tokenHash },
    include: cancellationInclude,
  });

  if (!tokenRecord) {
    return { ok: false, code: "INVALID_CANCELLATION_TOKEN" };
  }

  const preview = evaluateCancellation(tokenRecord);
  return preview.ok ? { ...preview, token } : preview;
}

export async function cancelAppointmentByToken(token: string, reason?: string | null) {
  const tokenHash = hashCancellationToken(token);

  return prisma.$transaction(async (tx) => {
    const tokenRecord = await tx.appointmentCancellationToken.findUnique({
      where: { tokenHash },
      include: cancellationInclude,
    });

    if (!tokenRecord) {
      throw new AppointmentCancellationError("INVALID_CANCELLATION_TOKEN");
    }

    const preview = evaluateCancellation(tokenRecord);
    if (!preview.ok) {
      throw new AppointmentCancellationError(preview.code);
    }

    await tx.appointmentCancellationToken.updateMany({
      where: {
        appointmentId: tokenRecord.appointmentId,
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });

    const paymentStatus =
      tokenRecord.appointment.paymentStatus === AppointmentPaymentStatus.PENDING
        ? AppointmentPaymentStatus.EXPIRED
        : tokenRecord.appointment.paymentStatus;

    await tx.appointment.update({
      where: { id: tokenRecord.appointmentId },
      data: {
        status: AppointmentStatus.CANCELLED,
        paymentStatus,
        cancelledAt: new Date(),
        cancelledBy: "CUSTOMER",
        cancellationReason: reason?.trim() || "Cancelada por el cliente.",
      },
    });

    await tx.appointmentPayment.updateMany({
      where: {
        appointmentId: tokenRecord.appointmentId,
        status: AppointmentPaymentStatus.PENDING,
      },
      data: { status: AppointmentPaymentStatus.EXPIRED },
    });

    // TODO Phase 6: review refunds when Mercado Pago supports
    // the desired business process safely.
    return tx.appointment.findUniqueOrThrow({
      where: { id: tokenRecord.appointmentId },
      include: {
        customer: true,
        barber: true,
        service: true,
        payments: true,
      },
    });
  });
}

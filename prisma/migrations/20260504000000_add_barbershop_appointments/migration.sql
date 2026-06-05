-- ONE DAY Barbería Phase 2: database-backed appointments and scheduling.

CREATE TYPE "AppointmentStatus" AS ENUM (
  'PENDING',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW'
);

CREATE TYPE "AppointmentPaymentMethod" AS ENUM (
  'CASH',
  'MERCADO_PAGO'
);

CREATE TYPE "AppointmentPaymentStatus" AS ENUM (
  'UNPAID',
  'PENDING',
  'PAID',
  'FAILED',
  'REFUNDED'
);

CREATE TABLE "Customer" (
  "id" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Barber" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "bio" TEXT,
  "specialties" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "imageUrl" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Barber_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Service" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "durationMinutes" INTEGER NOT NULL,
  "priceCents" INTEGER NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Appointment" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "barberId" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "appointmentDate" DATE NOT NULL,
  "startTime" VARCHAR(5) NOT NULL,
  "endTime" VARCHAR(5) NOT NULL,
  "status" "AppointmentStatus" NOT NULL DEFAULT 'PENDING',
  "paymentMethod" "AppointmentPaymentMethod" NOT NULL DEFAULT 'CASH',
  "paymentStatus" "AppointmentPaymentStatus" NOT NULL DEFAULT 'UNPAID',
  "notes" TEXT,
  "cancellationReason" TEXT,
  "cancelledAt" TIMESTAMP(3),
  "noShowFeeCents" INTEGER NOT NULL DEFAULT 10000,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BlockedSlot" (
  "id" TEXT NOT NULL,
  "barberId" TEXT NOT NULL,
  "blockDate" DATE NOT NULL,
  "startTime" VARCHAR(5) NOT NULL,
  "endTime" VARCHAR(5) NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BlockedSlot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");
CREATE INDEX "Customer_email_idx" ON "Customer"("email");
CREATE INDEX "Barber_isActive_idx" ON "Barber"("isActive");
CREATE INDEX "Service_isActive_idx" ON "Service"("isActive");
CREATE INDEX "Appointment_appointmentDate_idx" ON "Appointment"("appointmentDate");
CREATE INDEX "Appointment_barberId_appointmentDate_startTime_idx" ON "Appointment"("barberId", "appointmentDate", "startTime");
CREATE INDEX "Appointment_status_idx" ON "Appointment"("status");
CREATE INDEX "BlockedSlot_blockDate_idx" ON "BlockedSlot"("blockDate");
CREATE INDEX "BlockedSlot_barberId_blockDate_startTime_idx" ON "BlockedSlot"("barberId", "blockDate", "startTime");

ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_barberId_fkey"
  FOREIGN KEY ("barberId") REFERENCES "Barber"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_serviceId_fkey"
  FOREIGN KEY ("serviceId") REFERENCES "Service"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BlockedSlot"
  ADD CONSTRAINT "BlockedSlot_barberId_fkey"
  FOREIGN KEY ("barberId") REFERENCES "Barber"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- These lightweight checks keep malformed time and money values out while
-- overlap prevention remains in application logic for Phase 2.
ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_time_format_check"
  CHECK ("startTime" ~ '^[0-2][0-9]:[0-5][0-9]$' AND "endTime" ~ '^[0-2][0-9]:[0-5][0-9]$');

ALTER TABLE "BlockedSlot"
  ADD CONSTRAINT "BlockedSlot_time_format_check"
  CHECK ("startTime" ~ '^[0-2][0-9]:[0-5][0-9]$' AND "endTime" ~ '^[0-2][0-9]:[0-5][0-9]$');

ALTER TABLE "Service"
  ADD CONSTRAINT "Service_duration_price_check"
  CHECK ("durationMinutes" > 0 AND "priceCents" >= 0);

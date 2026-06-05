-- Phase 3: appointment payment records, pending online-payment holds,
-- and customer no-show penalty/lock foundations.

ALTER TYPE "AppointmentStatus" ADD VALUE 'PENDING_PAYMENT';
ALTER TYPE "AppointmentPaymentStatus" ADD VALUE 'EXPIRED';

CREATE TYPE "CustomerPenaltyType" AS ENUM (
  'NO_SHOW_FEE',
  'BOOKING_LOCK'
);

CREATE TYPE "CustomerPenaltyStatus" AS ENUM (
  'PENDING',
  'WAIVED',
  'PAID'
);

ALTER TABLE "Appointment"
  ADD COLUMN "cancellationDeadlineAt" TIMESTAMP(3);

CREATE TABLE "AppointmentPayment" (
  "id" TEXT NOT NULL,
  "appointmentId" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "providerPaymentId" TEXT,
  "providerPreferenceId" TEXT,
  "providerExternalReference" TEXT,
  "amountCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'MXN',
  "status" "AppointmentPaymentStatus" NOT NULL DEFAULT 'PENDING',
  "checkoutUrl" TEXT,
  "rawPayload" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "AppointmentPayment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AppointmentPayment_amountCents_check" CHECK ("amountCents" >= 0)
);

CREATE TABLE "CustomerPenalty" (
  "id" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "appointmentId" TEXT,
  "type" "CustomerPenaltyType" NOT NULL,
  "amountCents" INTEGER NOT NULL DEFAULT 10000,
  "status" "CustomerPenaltyStatus" NOT NULL DEFAULT 'PENDING',
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),

  CONSTRAINT "CustomerPenalty_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CustomerPenalty_amountCents_check" CHECK ("amountCents" >= 0)
);

CREATE INDEX "AppointmentPayment_appointmentId_idx"
  ON "AppointmentPayment"("appointmentId");
CREATE INDEX "AppointmentPayment_providerPaymentId_idx"
  ON "AppointmentPayment"("providerPaymentId");
CREATE INDEX "AppointmentPayment_providerPreferenceId_idx"
  ON "AppointmentPayment"("providerPreferenceId");
CREATE INDEX "AppointmentPayment_providerExternalReference_idx"
  ON "AppointmentPayment"("providerExternalReference");

CREATE UNIQUE INDEX "CustomerPenalty_appointmentId_type_key"
  ON "CustomerPenalty"("appointmentId", "type");
CREATE INDEX "CustomerPenalty_customerId_status_idx"
  ON "CustomerPenalty"("customerId", "status");
CREATE INDEX "CustomerPenalty_appointmentId_idx"
  ON "CustomerPenalty"("appointmentId");

ALTER TABLE "AppointmentPayment"
  ADD CONSTRAINT "AppointmentPayment_appointmentId_fkey"
  FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CustomerPenalty"
  ADD CONSTRAINT "CustomerPenalty_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CustomerPenalty"
  ADD CONSTRAINT "CustomerPenalty_appointmentId_fkey"
  FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

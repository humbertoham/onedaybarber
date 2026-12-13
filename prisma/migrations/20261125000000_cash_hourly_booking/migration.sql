BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE "BusinessSettings" (
  "id" INTEGER PRIMARY KEY DEFAULT 1 CHECK ("id" = 1),
  "name" TEXT NOT NULL DEFAULT 'ONE DAY Barbería',
  "phone" TEXT NOT NULL DEFAULT '614 443 4347',
  "address" TEXT NOT NULL DEFAULT 'Av. Heróico Colegio Militar #9103',
  "bookingDays" INTEGER NOT NULL DEFAULT 30 CHECK ("bookingDays" BETWEEN 1 AND 180),
  "cancellationHours" INTEGER NOT NULL DEFAULT 3 CHECK ("cancellationHours" BETWEEN 0 AND 168),
  "weeklyHours" JSONB NOT NULL DEFAULT '[]'
);

INSERT INTO "BusinessSettings" ("weeklyHours")
SELECT jsonb_agg(jsonb_build_object('day', day, 'start', '11:00', 'end', '20:00') ORDER BY day)
FROM generate_series(1, 6) AS day;

ALTER TABLE "Barber"
  ADD COLUMN "weeklyHours" JSONB,
  ADD COLUMN "photoKey" TEXT UNIQUE,
  ADD COLUMN "photoType" TEXT,
  ADD COLUMN "photoBytes" INTEGER;

CREATE TABLE "ScheduleException" (
  "id" TEXT PRIMARY KEY,
  "barberId" TEXT NOT NULL REFERENCES "Barber"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "date" DATE NOT NULL,
  "hours" JSONB NOT NULL,
  "reason" TEXT,
  UNIQUE ("barberId", "date")
);

CREATE TABLE "BookingRateLimit" (
  "key" TEXT PRIMARY KEY,
  "count" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "BookingRateLimit_expiresAt_idx" ON "BookingRateLimit"("expiresAt");

ALTER TABLE "Appointment"
  ADD COLUMN "hourly" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "startAt" TIMESTAMPTZ(3),
  ADD COLUMN "endAt" TIMESTAMPTZ(3),
  ADD COLUMN "priceCents" INTEGER,
  ADD COLUMN "paidAt" TIMESTAMPTZ(3),
  ADD COLUMN "requestKey" TEXT UNIQUE,
  ADD COLUMN "requestHash" TEXT;

-- Prefer the original recorded charge or quote. The service price is the only
-- recoverable value for historical cash bookings without a payment record.
UPDATE "Appointment" AS appointment SET "priceCents" = COALESCE(
  (SELECT payment."amountCents" FROM "AppointmentPayment" AS payment
   WHERE payment."appointmentId" = appointment.id
   ORDER BY (payment.status IN ('PAID', 'REFUNDED')) DESC, payment."createdAt", payment.id
   LIMIT 1),
  (SELECT service."priceCents" FROM "Service" AS service WHERE service.id = appointment."serviceId")
);
UPDATE "Appointment" AS appointment SET "paidAt" = (
  SELECT MIN(payment."updatedAt") AT TIME ZONE 'UTC' FROM "AppointmentPayment" AS payment
  WHERE payment."appointmentId" = appointment.id AND payment.status = 'PAID'
) WHERE appointment."paymentStatus" = 'PAID' AND appointment."paymentMethod" = 'CASH';

ALTER TABLE "Service" ALTER COLUMN "durationMinutes" SET DEFAULT 60;
ALTER TABLE "Appointment"
  ALTER COLUMN "priceCents" SET NOT NULL,
  ALTER COLUMN "hourly" SET DEFAULT true,
  ALTER COLUMN "status" SET DEFAULT 'CONFIRMED',
  ADD CONSTRAINT "Appointment_hourly_check" CHECK (
    NOT "hourly" OR (
      "startAt" IS NOT NULL AND "endAt" IS NOT NULL
      AND "startTime" ~ '^([01][0-9]|2[0-3]):00$' AND "endTime" ~ '^([01][0-9]|2[0-4]):00$'
      AND "startTime" < "endTime"
      AND "endAt" = "startAt" + INTERVAL '60 minutes'
      AND "startAt" = ("appointmentDate" + "startTime"::time) AT TIME ZONE 'America/Mexico_City'
      AND "endAt" = ("appointmentDate" + "endTime"::time) AT TIME ZONE 'America/Mexico_City'
    )
  );
CREATE INDEX "Appointment_paidAt_idx" ON "Appointment"("paidAt");

CREATE FUNCTION appointment_minute_range(start_value TEXT, end_value TEXT)
RETURNS int4range LANGUAGE SQL IMMUTABLE STRICT AS $$
  SELECT CASE
    WHEN start_value ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      AND end_value ~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$'
      AND start_value < end_value
    THEN int4range(
      substring(start_value, 1, 2)::int * 60 + substring(start_value, 4, 2)::int,
      substring(end_value, 1, 2)::int * 60 + substring(end_value, 4, 2)::int,
      '[)'
    )
    ELSE int4range(0, 1440, '[)')
  END;
$$;

-- Preserve pre-existing legacy overlaps while excluding all new/new and
-- new/legacy overlaps. Completed appointments still occupy their chair.
ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_hourly_overlap" EXCLUDE USING gist (
    "barberId" WITH =, "appointmentDate" WITH =,
    appointment_minute_range("startTime", "endTime") WITH &&
  ) WHERE ("hourly" AND "status" IN ('PENDING', 'CONFIRMED', 'COMPLETED')),
  ADD CONSTRAINT "Appointment_legacy_overlap" EXCLUDE USING gist (
    "barberId" WITH =, "appointmentDate" WITH =,
    appointment_minute_range("startTime", "endTime") WITH &&, "hourly" WITH <>
  ) WHERE ("status" IN ('PENDING', 'CONFIRMED', 'COMPLETED'));

COMMIT;

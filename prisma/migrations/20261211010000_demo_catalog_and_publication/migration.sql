BEGIN;

ALTER TABLE "Barber"
  ADD COLUMN "isBookable" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "restrictServices" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Service"
  ADD COLUMN "details" TEXT,
  ADD COLUMN "isBookable" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "referencePhoto" TEXT,
  ADD COLUMN "photoAlt" TEXT;

CREATE TABLE "_BarberServices" (
  "A" TEXT NOT NULL,
  "B" TEXT NOT NULL,
  CONSTRAINT "_BarberServices_AB_pkey" PRIMARY KEY ("A", "B"),
  CONSTRAINT "_BarberServices_A_fkey" FOREIGN KEY ("A") REFERENCES "Barber"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "_BarberServices_B_fkey" FOREIGN KEY ("B") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "_BarberServices_B_index" ON "_BarberServices"("B");

CREATE TABLE "HaircutStyle" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "characteristics" TEXT NOT NULL,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isVisible" BOOLEAN NOT NULL DEFAULT true,
  "isDemo" BOOLEAN NOT NULL DEFAULT false,
  "serviceId" TEXT,
  "referencePhoto" TEXT,
  "photoAlt" TEXT,
  "photoKey" TEXT,
  "photoType" TEXT,
  "photoBytes" INTEGER,
  CONSTRAINT "HaircutStyle_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "HaircutStyle_photoKey_key" ON "HaircutStyle"("photoKey");

-- Existing settings keep their online behavior. New installations require an explicit opening.
ALTER TABLE "BusinessSettings"
  ADD COLUMN "onlineBookingEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "demoSeededAt" TIMESTAMP(3),
  ADD COLUMN "bookingReviewRequired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "BusinessSettings"
  ALTER COLUMN "onlineBookingEnabled" SET DEFAULT false,
  ALTER COLUMN "bookingReviewRequired" SET DEFAULT true;

-- Preserve the recorded local time and UTC instants on earlier appointments.
ALTER TABLE "Appointment"
  ADD COLUMN "scheduledTimeZone" TEXT NOT NULL DEFAULT 'America/Mexico_City',
  DROP CONSTRAINT "Appointment_hourly_check";
ALTER TABLE "Appointment"
  ALTER COLUMN "scheduledTimeZone" SET DEFAULT 'America/Chihuahua',
  ADD CONSTRAINT "Appointment_hourly_check" CHECK (
    NOT "hourly" OR (
      "startAt" IS NOT NULL AND "endAt" IS NOT NULL
      AND "startTime" ~ '^([01][0-9]|2[0-3]):00$' AND "endTime" ~ '^([01][0-9]|2[0-4]):00$'
      AND "startTime" < "endTime"
      AND "endAt" = "startAt" + INTERVAL '60 minutes'
      AND "scheduledTimeZone" IN ('America/Chihuahua', 'America/Mexico_City')
      AND "startAt" = ("appointmentDate" + "startTime"::time) AT TIME ZONE "scheduledTimeZone"
      AND "endAt" = ("appointmentDate" + "endTime"::time) AT TIME ZONE "scheduledTimeZone"
    )
  );

COMMIT;

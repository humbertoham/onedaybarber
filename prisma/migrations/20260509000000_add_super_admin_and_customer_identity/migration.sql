-- Phase 6: role hardening, active users, customer identity matching, and penalty resolution notes.

ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Customer"
  ADD COLUMN IF NOT EXISTS "normalizedPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "normalizedEmail" TEXT;

UPDATE "Customer"
SET
  "normalizedPhone" = CASE
    WHEN length(regexp_replace("phone", '[^0-9]', '', 'g')) = 10
      THEN concat('52', regexp_replace("phone", '[^0-9]', '', 'g'))
    WHEN length(regexp_replace("phone", '[^0-9]', '', 'g')) = 11
      AND regexp_replace("phone", '[^0-9]', '', 'g') LIKE '1%'
      THEN concat('52', substring(regexp_replace("phone", '[^0-9]', '', 'g') from 2))
    ELSE regexp_replace("phone", '[^0-9]', '', 'g')
  END,
  "normalizedEmail" = lower(NULLIF(trim("email"), ''))
WHERE "normalizedPhone" IS NULL
   OR ("email" IS NOT NULL AND "normalizedEmail" IS NULL);

CREATE INDEX IF NOT EXISTS "Customer_normalizedPhone_idx" ON "Customer"("normalizedPhone");
CREATE INDEX IF NOT EXISTS "Customer_normalizedEmail_idx" ON "Customer"("normalizedEmail");

ALTER TABLE "CustomerPenalty"
  ADD COLUMN IF NOT EXISTS "resolutionNote" TEXT,
  ADD COLUMN IF NOT EXISTS "resolvedByUserId" TEXT;

BEGIN;

ALTER TABLE "Service"
  ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0 CHECK ("displayOrder" >= 0),
  ADD COLUMN "photoKey" TEXT UNIQUE,
  ADD COLUMN "photoType" TEXT,
  ADD COLUMN "photoBytes" INTEGER;
CREATE INDEX "Service_isActive_displayOrder_name_idx" ON "Service"("isActive", "displayOrder", "name");

ALTER TABLE "BusinessSettings"
  ADD COLUMN "whatsappNumber" TEXT,
  ADD COLUMN "instagramUrl" TEXT DEFAULT 'https://www.instagram.com/onedaybarberia/',
  ADD COLUMN "facebookUrl" TEXT DEFAULT 'https://www.facebook.com/share/1CxLhjCfgf/';

CREATE TABLE "BusinessClosure" (
  "date" DATE PRIMARY KEY,
  "reason" TEXT
);

COMMIT;

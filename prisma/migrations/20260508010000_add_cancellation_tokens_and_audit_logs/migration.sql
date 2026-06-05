-- Phase 4: secure customer cancellation links and basic admin audit logs.

ALTER TABLE "Appointment"
  ADD COLUMN "cancelledBy" TEXT;

CREATE TABLE "AppointmentCancellationToken" (
  "id" TEXT NOT NULL,
  "appointmentId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AppointmentCancellationToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdminAuditLog" (
  "id" TEXT NOT NULL,
  "actorId" TEXT,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AppointmentCancellationToken_tokenHash_key"
  ON "AppointmentCancellationToken"("tokenHash");
CREATE INDEX "AppointmentCancellationToken_appointmentId_idx"
  ON "AppointmentCancellationToken"("appointmentId");
CREATE INDEX "AppointmentCancellationToken_expiresAt_idx"
  ON "AppointmentCancellationToken"("expiresAt");

CREATE INDEX "AdminAuditLog_entityType_entityId_idx"
  ON "AdminAuditLog"("entityType", "entityId");
CREATE INDEX "AdminAuditLog_action_createdAt_idx"
  ON "AdminAuditLog"("action", "createdAt");
CREATE INDEX "AdminAuditLog_createdAt_idx"
  ON "AdminAuditLog"("createdAt");

ALTER TABLE "AppointmentCancellationToken"
  ADD CONSTRAINT "AppointmentCancellationToken_appointmentId_fkey"
  FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

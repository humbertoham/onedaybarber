-- Phase 8 — scheduling integrity helpers (manual / opt-in).
--
-- These statements are SAFE to run on a live database:
--   * `CREATE INDEX IF NOT EXISTS` only ADDS structures.
--   * No data is rewritten, no constraints are tightened.
--   * Each one targets queries that `assertSlotIsAvailable`,
--     `findOverlappingActiveAppointment`, and the PENDING_PAYMENT sweep
--     run hot.
--
-- The application does NOT depend on these indexes for correctness; they
-- are purely a performance / lock-window improvement. The Prisma schema
-- already declares the (barberId, appointmentDate, startTime) and
-- (barberId, blockDate, startTime) composites; what is added here covers
-- the additional access patterns introduced in Phase 8.
--
-- Apply with:
--   psql "$DATABASE_URL" -f scripts/sql/phase-8-scheduling-integrity.sql
--
-- Running it twice is a no-op.

-- 1. Range-overlap lookups also filter by endTime in Phase 8. A composite
--    index that includes endTime makes
--      WHERE barberId=? AND appointmentDate=?
--        AND status IN (PENDING, PENDING_PAYMENT, CONFIRMED)
--        AND startTime < ? AND endTime > ?
--    fully index-only.
CREATE INDEX IF NOT EXISTS "appointment_overlap_lookup_idx"
  ON "Appointment" ("barberId", "appointmentDate", "startTime", "endTime", "status");

-- 2. The opportunistic PENDING_PAYMENT expiration sweep filters by
--    (status, paymentStatus, createdAt). A partial index keeps it tiny:
CREATE INDEX IF NOT EXISTS "appointment_pending_payment_sweep_idx"
  ON "Appointment" ("createdAt")
  WHERE "status" = 'PENDING_PAYMENT' AND "paymentStatus" = 'PENDING';

-- 3. BlockedSlot range overlap (mirrors the appointment one).
CREATE INDEX IF NOT EXISTS "blocked_slot_overlap_lookup_idx"
  ON "BlockedSlot" ("barberId", "blockDate", "startTime", "endTime");

-- TODO Phase 9: evaluate a Postgres EXCLUSION CONSTRAINT using btree_gist
-- to enforce non-overlap at the database layer:
--
--   CREATE EXTENSION IF NOT EXISTS btree_gist;
--   ALTER TABLE "Appointment"
--     ADD CONSTRAINT appointment_no_overlap EXCLUDE USING gist (
--       "barberId" WITH =,
--       "appointmentDate" WITH =,
--       tstzrange(
--         ("appointmentDate" + "startTime"::time)::timestamptz,
--         ("appointmentDate" + "endTime"::time)::timestamptz,
--         '[)'
--       ) WITH &&
--     ) WHERE ("status" IN ('PENDING','PENDING_PAYMENT','CONFIRMED'));
--
-- It is intentionally NOT applied here because:
--   1. It requires the `btree_gist` Postgres extension, which Neon supports
--      but must be enabled per project. Enabling extensions during a Prisma
--      migration is not portable.
--   2. The expression `("appointmentDate" + "startTime"::time)` cannot be
--      expressed in Prisma schema today, so we cannot model it without
--      lying to the migration history.
--   3. Application-level Serializable transactions + the indexes above are
--      already sufficient for the current load. Move to a true exclusion
--      constraint only if conflict throughput becomes a real problem.

-- Barber photos are intentionally not stored in the database.
-- The admin UI now uses generated initials avatars instead.
ALTER TABLE "Barber" DROP COLUMN IF EXISTS "imageUrl";

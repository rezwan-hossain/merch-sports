-- NID or birth registration number per runner (digits only).
-- Nullable: registrations made before this have none. Required at online
-- checkout by the app (lib/registration-validation.ts), not by the database.
ALTER TABLE "registrations" ADD COLUMN "nationalId" TEXT;

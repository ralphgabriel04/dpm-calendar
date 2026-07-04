-- Wave 7.3a — persist onboarding answers on UserPreferences.
-- All columns are additive and optional/defaulted, so existing rows stay valid
-- (soft migration: no backfill required).

-- AlterTable
ALTER TABLE "UserPreferences"
    ADD COLUMN "role" TEXT,
    ADD COLUMN "referralSource" TEXT,
    ADD COLUMN "goals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "selectedCalendars" TEXT[] DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "recurringTasks" JSONB;

-- DPM Academy — learning / mastery layer (additive, reversible: only new
-- enums, tables, columns + FKs/indexes; no drops, no data changes).
--
-- Progress is derived from REAL actions via LearningEvent — no seeded progress.
-- Safe to apply with `prisma migrate deploy`.

-- CreateEnum
CREATE TYPE "AcademyLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "AcademyAssetType" AS ENUM ('VIDEO', 'TRANSCRIPT', 'GUIDE', 'CHECKLIST');

-- CreateEnum
CREATE TYPE "AcademyStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'ACTION_REQUIRED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ValidationStatus" AS ENUM ('PENDING', 'VALIDATED');

-- AlterTable
ALTER TABLE "UserPreferences"
  ADD COLUMN "music" JSONB,
  ADD COLUMN "reminders" JSONB,
  ADD COLUMN "toursSeen" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "AcademyModule" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "level" "AcademyLevel" NOT NULL,
    "titleKey" TEXT NOT NULL,
    "summaryKey" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "xp" INTEGER NOT NULL,
    "badgeId" TEXT,
    "requiredActionType" TEXT,
    "actionRoute" TEXT,
    "order" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AcademyModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademyLessonAsset" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "type" "AcademyAssetType" NOT NULL,
    "locale" TEXT NOT NULL,
    "url" TEXT,
    "content" TEXT,
    "durationSeconds" INTEGER,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AcademyLessonAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserAcademyProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "status" "AcademyStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "videoSeenAt" TIMESTAMP(3),
    "transcriptReadAt" TIMESTAMP(3),
    "checklistCompletedAt" TIMESTAMP(3),
    "questionAnsweredAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "xpAwarded" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserAcademyProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserBadge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "badgeId" TEXT NOT NULL,
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sourceModuleId" TEXT,

    CONSTRAINT "UserBadge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "moduleId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionValidation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "requiredActionType" TEXT NOT NULL,
    "status" "ValidationStatus" NOT NULL DEFAULT 'PENDING',
    "validatedByEventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validatedAt" TIMESTAMP(3),

    CONSTRAINT "ActionValidation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AcademyModule_slug_key" ON "AcademyModule"("slug");

-- CreateIndex
CREATE INDEX "AcademyModule_path_level_order_idx" ON "AcademyModule"("path", "level", "order");

-- CreateIndex
CREATE INDEX "AcademyLessonAsset_moduleId_locale_idx" ON "AcademyLessonAsset"("moduleId", "locale");

-- CreateIndex
CREATE INDEX "UserAcademyProgress_userId_status_idx" ON "UserAcademyProgress"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "UserAcademyProgress_userId_moduleId_key" ON "UserAcademyProgress"("userId", "moduleId");

-- CreateIndex
CREATE INDEX "UserBadge_userId_idx" ON "UserBadge"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserBadge_userId_badgeId_key" ON "UserBadge"("userId", "badgeId");

-- CreateIndex
CREATE INDEX "LearningEvent_userId_type_createdAt_idx" ON "LearningEvent"("userId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "ActionValidation_userId_moduleId_idx" ON "ActionValidation"("userId", "moduleId");

-- AddForeignKey
ALTER TABLE "AcademyLessonAsset" ADD CONSTRAINT "AcademyLessonAsset_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "AcademyModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserAcademyProgress" ADD CONSTRAINT "UserAcademyProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserAcademyProgress" ADD CONSTRAINT "UserAcademyProgress_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "AcademyModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningEvent" ADD CONSTRAINT "LearningEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionValidation" ADD CONSTRAINT "ActionValidation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

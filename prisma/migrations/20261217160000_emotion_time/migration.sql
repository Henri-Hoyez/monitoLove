-- AlterTable
ALTER TABLE "EmotionMark" ADD COLUMN "occurredAt" TIMESTAMP(3);

-- Les notes déjà posées n'avaient pas d'heure. Midi sert de repère.
UPDATE "EmotionMark" SET "occurredAt" = ("date" || ' 12:00:00')::timestamp WHERE "occurredAt" IS NULL;

ALTER TABLE "EmotionMark" ALTER COLUMN "occurredAt" SET NOT NULL;

-- DropIndex
DROP INDEX "EmotionMark_emotionId_date_key";

-- CreateIndex
CREATE INDEX "EmotionMark_userId_occurredAt_idx" ON "EmotionMark"("userId", "occurredAt");

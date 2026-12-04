-- CreateEnum
CREATE TYPE "ActivityCategory" AS ENUM ('COST', 'SUPPORT', 'REGULATION');

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN "category" "ActivityCategory";

-- Les activités déjà là reçoivent la famille de leur nom connu.
UPDATE "Activity" SET "category" = 'COST' WHERE "nameKey" IN ('travail', 'work');
UPDATE "Activity" SET "category" = 'SUPPORT' WHERE "nameKey" = 'social';
UPDATE "Activity" SET "category" = 'REGULATION' WHERE "category" IS NULL;

ALTER TABLE "Activity" ALTER COLUMN "category" SET NOT NULL;

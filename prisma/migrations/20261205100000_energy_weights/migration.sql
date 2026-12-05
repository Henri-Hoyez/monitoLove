-- CreateEnum
CREATE TYPE "EnergySource" AS ENUM ('CHECKIN', 'IDEATION', 'MOMENT', 'ACTIVITY');

-- CreateTable
CREATE TABLE "EnergyWeight" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" "EnergySource" NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnergyWeight_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EnergyWeight_userId_source_sourceKey_key" ON "EnergyWeight"("userId", "source", "sourceKey");

-- CreateIndex
CREATE INDEX "EnergyWeight_userId_idx" ON "EnergyWeight"("userId");

-- AddForeignKey
ALTER TABLE "EnergyWeight" ADD CONSTRAINT "EnergyWeight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

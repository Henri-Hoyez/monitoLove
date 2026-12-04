CREATE TYPE "CheckinKind" AS ENUM ('SCALE', 'BOOLEAN');

CREATE TYPE "CheckinBuiltin" AS ENUM ('ENERGY', 'MENTAL', 'PHYSICAL', 'SLEEP');

CREATE TABLE "CheckinMetric" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "kind" "CheckinKind" NOT NULL,
    "builtin" "CheckinBuiltin",
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CheckinMetric_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CheckinAnswer" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "metricId" TEXT NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "scaleValue" INTEGER,
    "boolValue" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CheckinAnswer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CheckinMetric_userId_nameKey_key" ON "CheckinMetric"("userId", "nameKey");

CREATE UNIQUE INDEX "CheckinMetric_userId_builtin_key" ON "CheckinMetric"("userId", "builtin");

CREATE INDEX "CheckinMetric_userId_position_idx" ON "CheckinMetric"("userId", "position");

CREATE UNIQUE INDEX "CheckinAnswer_metricId_date_key" ON "CheckinAnswer"("metricId", "date");

CREATE INDEX "CheckinAnswer_userId_date_idx" ON "CheckinAnswer"("userId", "date");

ALTER TABLE "CheckinMetric" ADD CONSTRAINT "CheckinMetric_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CheckinAnswer" ADD CONSTRAINT "CheckinAnswer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CheckinAnswer" ADD CONSTRAINT "CheckinAnswer_metricId_fkey" FOREIGN KEY ("metricId") REFERENCES "CheckinMetric"("id") ON DELETE CASCADE ON UPDATE CASCADE;

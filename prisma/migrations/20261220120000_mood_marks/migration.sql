-- CreateTable
CREATE TABLE "MoodMark" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "mood" INTEGER NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MoodMark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MoodMark_userId_date_idx" ON "MoodMark"("userId", "date");

-- CreateIndex
CREATE INDEX "MoodMark_userId_occurredAt_idx" ON "MoodMark"("userId", "occurredAt");

-- AddForeignKey
ALTER TABLE "MoodMark" ADD CONSTRAINT "MoodMark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

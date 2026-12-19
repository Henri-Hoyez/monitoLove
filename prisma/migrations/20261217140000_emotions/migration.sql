-- CreateTable
CREATE TABLE "Emotion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Emotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmotionMark" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emotionId" TEXT NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmotionMark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Emotion_userId_idx" ON "Emotion"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Emotion_userId_nameKey_key" ON "Emotion"("userId", "nameKey");

-- CreateIndex
CREATE INDEX "EmotionMark_userId_date_idx" ON "EmotionMark"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "EmotionMark_emotionId_date_key" ON "EmotionMark"("emotionId", "date");

-- AddForeignKey
ALTER TABLE "Emotion" ADD CONSTRAINT "Emotion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmotionMark" ADD CONSTRAINT "EmotionMark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmotionMark" ADD CONSTRAINT "EmotionMark_emotionId_fkey" FOREIGN KEY ("emotionId") REFERENCES "Emotion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "ThoughtNode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "tone" TEXT NOT NULL DEFAULT 'lilac',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ThoughtNode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ThoughtLink" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ThoughtLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ThoughtNode_userId_idx" ON "ThoughtNode"("userId");

-- CreateIndex
CREATE INDEX "ThoughtLink_userId_idx" ON "ThoughtLink"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ThoughtLink_fromId_toId_key" ON "ThoughtLink"("fromId", "toId");

-- AddForeignKey
ALTER TABLE "ThoughtNode" ADD CONSTRAINT "ThoughtNode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ThoughtLink" ADD CONSTRAINT "ThoughtLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ThoughtLink" ADD CONSTRAINT "ThoughtLink_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "ThoughtNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ThoughtLink" ADD CONSTRAINT "ThoughtLink_toId_fkey" FOREIGN KEY ("toId") REFERENCES "ThoughtNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

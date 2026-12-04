-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TimestampedEventType" AS ENUM ('SUICIDAL_IDEATION', 'IMPORTANT_MOMENT', 'SPORT', 'SOCIAL', 'OTHER');

-- CreateEnum
CREATE TYPE "EvaluationType" AS ENUM ('INSTANT', 'TREND_CONSECUTIVE', 'TREND_AVERAGE');

-- CreateEnum
CREATE TYPE "RuleMetric" AS ENUM ('SUICIDAL_IDEATION', 'ENERGY', 'MENTAL_STATE', 'SLEEP_QUALITY', 'WORK_MINUTES');

-- CreateEnum
CREATE TYPE "ComparisonOperator" AS ENUM ('LT', 'LTE', 'GT', 'GTE', 'EQ', 'EXISTS');

-- CreateEnum
CREATE TYPE "ActionType" AS ENUM ('REDUCE_WORK', 'INCREASE_WORK', 'ADD_SOCIAL_SLOT', 'ADD_CALM_SLOT', 'NOTIFY_ONLY');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'APPLIED');

-- CreateTable
CREATE TABLE "UserConfig" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Paris',
    "apiKeyHash" TEXT,
    "caldavUrl" TEXT,
    "caldavUsername" TEXT,
    "caldavAppPasswordEncrypted" TEXT,
    "defaultTransitionMinutes" INTEGER NOT NULL DEFAULT 15,
    "workKeywords" TEXT[] NOT NULL DEFAULT ARRAY['meeting', 'réunion', 'call']::TEXT[],
    "evaluationLocalTime" TEXT NOT NULL DEFAULT '21:00',
    "morningReminderLocalTime" TEXT DEFAULT '08:30',
    "eveningReminderLocalTime" TEXT DEFAULT '21:30',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "wakeTime" TIMESTAMP(3),
    "sleepTime" TIMESTAMP(3),
    "sleepQuality" INTEGER,
    "energyLevel" INTEGER,
    "mentalState" INTEGER,
    "physicalState" INTEGER,
    "workMinutes" INTEGER,
    "socialMinutes" INTEGER,
    "sportMinutes" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimestampedEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "TimestampedEventType" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "context" TEXT,
    "intensity" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimestampedEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "evaluationType" "EvaluationType" NOT NULL,
    "metric" "RuleMetric" NOT NULL,
    "operator" "ComparisonOperator" NOT NULL,
    "threshold" DOUBLE PRECISION NOT NULL,
    "windowDays" INTEGER NOT NULL,
    "actionType" "ActionType" NOT NULL,
    "actionParams" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduleProposal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "targetDate" VARCHAR(10) NOT NULL,
    "triggeredRules" JSONB NOT NULL,
    "summaryMessage" TEXT NOT NULL,
    "proposedEvents" JSONB NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScheduleProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserConfig_email_key" ON "UserConfig"("email");

-- CreateIndex
CREATE INDEX "DailyLog_date_idx" ON "DailyLog"("date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyLog_userId_date_key" ON "DailyLog"("userId", "date");

-- CreateIndex
CREATE INDEX "TimestampedEvent_userId_occurredAt_idx" ON "TimestampedEvent"("userId", "occurredAt");

-- CreateIndex
CREATE INDEX "TimestampedEvent_type_occurredAt_idx" ON "TimestampedEvent"("type", "occurredAt");

-- CreateIndex
CREATE INDEX "Rule_userId_isActive_idx" ON "Rule"("userId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Rule_userId_name_key" ON "Rule"("userId", "name");

-- CreateIndex
CREATE INDEX "ScheduleProposal_userId_targetDate_idx" ON "ScheduleProposal"("userId", "targetDate");

-- CreateIndex
CREATE INDEX "ScheduleProposal_status_idx" ON "ScheduleProposal"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "PushSubscription_userId_idx" ON "PushSubscription"("userId");

-- AddForeignKey
ALTER TABLE "DailyLog" ADD CONSTRAINT "DailyLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimestampedEvent" ADD CONSTRAINT "TimestampedEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rule" ADD CONSTRAINT "Rule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleProposal" ADD CONSTRAINT "ScheduleProposal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

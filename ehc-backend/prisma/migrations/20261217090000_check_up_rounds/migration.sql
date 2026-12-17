-- Deploy through prisma migrate deploy only.
-- Check-up rounds: leaders shuffled onto members, workers and first-timers of the same gender.
-- Additive: two new tables and an enum, no existing row changes.

-- CreateEnum
CREATE TYPE "CheckUpRoundStatus" AS ENUM ('DRAFT', 'APPROVED');

-- CreateTable
CREATE TABLE "CheckUpRound" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "status" "CheckUpRoundStatus" NOT NULL DEFAULT 'DRAFT',
    "groups" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "visitorDays" SMALLINT NOT NULL DEFAULT 90,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMPTZ(3),

    CONSTRAINT "CheckUpRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckUpAssignment" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "subjectKind" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "gender" TEXT,
    "leaderId" TEXT,
    "notifiedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckUpAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CheckUpRound_tenantId_createdAt_idx" ON "CheckUpRound"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "CheckUpAssignment_leaderId_idx" ON "CheckUpAssignment"("leaderId");

-- CreateIndex
CREATE UNIQUE INDEX "CheckUpAssignment_roundId_subjectKind_subjectId_key" ON "CheckUpAssignment"("roundId", "subjectKind", "subjectId");

-- AddForeignKey
ALTER TABLE "CheckUpRound" ADD CONSTRAINT "CheckUpRound_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckUpAssignment" ADD CONSTRAINT "CheckUpAssignment_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "CheckUpRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckUpAssignment" ADD CONSTRAINT "CheckUpAssignment_leaderId_fkey" FOREIGN KEY ("leaderId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;


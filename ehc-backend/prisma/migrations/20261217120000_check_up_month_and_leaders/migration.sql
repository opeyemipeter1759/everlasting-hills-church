-- Deploy through prisma migrate deploy only.
-- Check-ups: each round is for a month, and admins can add a check-up leader by name.
-- Existing rounds get the month they were created in (Africa/Lagos).

-- AlterTable
ALTER TABLE "CheckUpRound" ADD COLUMN "month" TEXT;
UPDATE "CheckUpRound" SET "month" = to_char("createdAt" AT TIME ZONE 'Africa/Lagos', 'YYYY-MM') WHERE "month" IS NULL;
ALTER TABLE "CheckUpRound" ALTER COLUMN "month" SET NOT NULL;

-- CreateTable
CREATE TABLE "CheckUpLeader" (
    "tenantId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "addedById" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckUpLeader_pkey" PRIMARY KEY ("tenantId","memberId")
);

-- CreateIndex
CREATE UNIQUE INDEX "CheckUpLeader_memberId_key" ON "CheckUpLeader"("memberId");

-- AddForeignKey
ALTER TABLE "CheckUpLeader" ADD CONSTRAINT "CheckUpLeader_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckUpLeader" ADD CONSTRAINT "CheckUpLeader_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS on with no policies, like every table: only the API (which bypasses RLS) reads them.
ALTER TABLE "CheckUpRound" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CheckUpAssignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CheckUpLeader" ENABLE ROW LEVEL SECURITY;

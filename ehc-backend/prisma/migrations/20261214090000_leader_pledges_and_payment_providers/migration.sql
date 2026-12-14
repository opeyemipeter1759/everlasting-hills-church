-- Deploy through prisma migrate deploy only.
-- Leaders' monthly pledges (campaigns with a monthly target, pledges, their
-- revisions, payments, prompt snoozes and reminder log), and the giving table
-- opened to more gateways than Paystack (provider, purpose, metadata).
-- Money is whole kobo in BIGINT. Months are "YYYY-MM" in Africa/Lagos.
-- Every new table has row level security on, with no policies: deny-all to the
-- Supabase data API, like every other table. The API decides who sees what.

-- CreateEnum
CREATE TYPE "PledgeCampaignStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "LeaderPledgeStatus" AS ENUM ('ACTIVE', 'PAUSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PledgePaymentMethod" AS ENUM ('PAYSTACK', 'FLUTTERWAVE', 'OPAY', 'TRANSFER', 'CASH', 'OTHER');

-- AlterTable
ALTER TABLE "GivingRecord" ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'paystack',
ADD COLUMN     "purpose" TEXT NOT NULL DEFAULT 'giving';

-- CreateTable
CREATE TABLE "PledgeSettings" (
    "tenantId" TEXT NOT NULL,
    "eligibleRoles" "Role"[] DEFAULT ARRAY['PASTOR', 'ADMIN_HEAD', 'ADMIN', 'UNIT_LEAD']::"Role"[],
    "updatedById" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PledgeSettings_pkey" PRIMARY KEY ("tenantId")
);

-- CreateTable
CREATE TABLE "PledgeCampaign" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "targetMonthlyKobo" BIGINT NOT NULL,
    "minPledgeKobo" BIGINT NOT NULL DEFAULT 0,
    "startMonth" TEXT NOT NULL,
    "endMonth" TEXT,
    "status" "PledgeCampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PledgeCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaderPledge" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "monthlyAmountKobo" BIGINT NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "startMonth" TEXT NOT NULL,
    "status" "LeaderPledgeStatus" NOT NULL DEFAULT 'ACTIVE',
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaderPledge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaderPledgeRevision" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "pledgeId" TEXT NOT NULL,
    "monthlyAmountKobo" BIGINT NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "status" "LeaderPledgeStatus" NOT NULL,
    "effectiveFromMonth" TEXT NOT NULL,
    "changedById" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaderPledgeRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaderPledgePayment" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "pledgeId" TEXT NOT NULL,
    "periodMonth" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "method" "PledgePaymentMethod" NOT NULL,
    "reference" TEXT,
    "recordedById" TEXT,
    "note" TEXT,
    "paidAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaderPledgePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaderPledgePromptState" (
    "profileId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "snoozedUntil" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LeaderPledgePromptState_pkey" PRIMARY KEY ("profileId","campaignId")
);

-- CreateTable
CREATE TABLE "LeaderPledgeReminder" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "pledgeId" TEXT NOT NULL,
    "periodMonth" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sentAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaderPledgeReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PledgeCampaign_tenantId_status_idx" ON "PledgeCampaign"("tenantId", "status");

-- CreateIndex
CREATE INDEX "LeaderPledge_tenantId_campaignId_status_idx" ON "LeaderPledge"("tenantId", "campaignId", "status");

-- CreateIndex
CREATE INDEX "LeaderPledge_profileId_idx" ON "LeaderPledge"("profileId");

-- CreateIndex
CREATE INDEX "LeaderPledgeRevision_pledgeId_effectiveFromMonth_idx" ON "LeaderPledgeRevision"("pledgeId", "effectiveFromMonth");

-- CreateIndex
CREATE UNIQUE INDEX "LeaderPledgePayment_reference_key" ON "LeaderPledgePayment"("reference");

-- CreateIndex
CREATE INDEX "LeaderPledgePayment_tenantId_periodMonth_idx" ON "LeaderPledgePayment"("tenantId", "periodMonth");

-- CreateIndex
CREATE INDEX "LeaderPledgePayment_pledgeId_periodMonth_idx" ON "LeaderPledgePayment"("pledgeId", "periodMonth");

-- CreateIndex
CREATE UNIQUE INDEX "LeaderPledgeReminder_pledgeId_periodMonth_kind_key" ON "LeaderPledgeReminder"("pledgeId", "periodMonth", "kind");

-- AddForeignKey
ALTER TABLE "PledgeSettings" ADD CONSTRAINT "PledgeSettings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PledgeCampaign" ADD CONSTRAINT "PledgeCampaign_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaderPledge" ADD CONSTRAINT "LeaderPledge_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaderPledge" ADD CONSTRAINT "LeaderPledge_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "PledgeCampaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaderPledgeRevision" ADD CONSTRAINT "LeaderPledgeRevision_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaderPledgeRevision" ADD CONSTRAINT "LeaderPledgeRevision_pledgeId_fkey" FOREIGN KEY ("pledgeId") REFERENCES "LeaderPledge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaderPledgePayment" ADD CONSTRAINT "LeaderPledgePayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaderPledgePayment" ADD CONSTRAINT "LeaderPledgePayment_pledgeId_fkey" FOREIGN KEY ("pledgeId") REFERENCES "LeaderPledge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaderPledgePromptState" ADD CONSTRAINT "LeaderPledgePromptState_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaderPledgeReminder" ADD CONSTRAINT "LeaderPledgeReminder_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey

-- AddForeignKey
ALTER TABLE "LeaderPledgeReminder" ADD CONSTRAINT "LeaderPledgeReminder_pledgeId_fkey" FOREIGN KEY ("pledgeId") REFERENCES "LeaderPledge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One ACTIVE campaign per church.
CREATE UNIQUE INDEX "PledgeCampaign_one_active_per_tenant" ON "PledgeCampaign"("tenantId") WHERE "status" = 'ACTIVE';

-- One pledge per leader per campaign that is not cancelled.
CREATE UNIQUE INDEX "LeaderPledge_one_live_per_leader" ON "LeaderPledge"("campaignId", "profileId") WHERE "status" <> 'CANCELLED';

-- Values the API also checks, held by the database too.
ALTER TABLE "PledgeCampaign" ADD CONSTRAINT "PledgeCampaign_amounts_check" CHECK ("targetMonthlyKobo" > 0 AND "minPledgeKobo" >= 0);
ALTER TABLE "PledgeCampaign" ADD CONSTRAINT "PledgeCampaign_months_check" CHECK ("startMonth" ~ '^\d{4}-(0[1-9]|1[0-2])$' AND ("endMonth" IS NULL OR ("endMonth" ~ '^\d{4}-(0[1-9]|1[0-2])$' AND "endMonth" >= "startMonth")));
ALTER TABLE "LeaderPledge" ADD CONSTRAINT "LeaderPledge_amount_check" CHECK ("monthlyAmountKobo" > 0);
ALTER TABLE "LeaderPledge" ADD CONSTRAINT "LeaderPledge_due_day_check" CHECK ("dueDay" BETWEEN 1 AND 31);
ALTER TABLE "LeaderPledgeRevision" ADD CONSTRAINT "LeaderPledgeRevision_values_check" CHECK ("monthlyAmountKobo" > 0 AND "dueDay" BETWEEN 1 AND 31);
ALTER TABLE "LeaderPledgePayment" ADD CONSTRAINT "LeaderPledgePayment_amount_check" CHECK ("amountKobo" > 0);
ALTER TABLE "LeaderPledgeReminder" ADD CONSTRAINT "LeaderPledgeReminder_kind_check" CHECK ("kind" IN ('BEFORE', 'AFTER'));

-- Row level security: on, no policies.
ALTER TABLE "PledgeSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PledgeCampaign" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeaderPledge" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeaderPledgeRevision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeaderPledgePayment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeaderPledgePromptState" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeaderPledgeReminder" ENABLE ROW LEVEL SECURITY;

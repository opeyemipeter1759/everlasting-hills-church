-- Deploy through prisma migrate deploy only.
-- A pledge campaign no longer needs a monthly target: leaders pledge what they
-- can, and the church tracks what is pledged and received. Existing targets stay.

ALTER TABLE "PledgeCampaign" ALTER COLUMN "targetMonthlyKobo" DROP NOT NULL;
ALTER TABLE "PledgeCampaign" DROP CONSTRAINT IF EXISTS "PledgeCampaign_amounts_check";
ALTER TABLE "PledgeCampaign" ADD CONSTRAINT "PledgeCampaign_amounts_check" CHECK (("targetMonthlyKobo" IS NULL OR "targetMonthlyKobo" > 0) AND "minPledgeKobo" >= 0);

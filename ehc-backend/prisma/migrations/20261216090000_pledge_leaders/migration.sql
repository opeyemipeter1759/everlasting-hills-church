-- People an admin names as leaders for pledging who hold no role or unit.
-- It grants nothing else: no role, no unit, no admin access.
CREATE TABLE "PledgeLeader" (
    "tenantId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "addedById" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PledgeLeader_pkey" PRIMARY KEY ("tenantId", "profileId")
);

CREATE INDEX "PledgeLeader_profileId_idx" ON "PledgeLeader"("profileId");

ALTER TABLE "PledgeLeader" ADD CONSTRAINT "PledgeLeader_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PledgeLeader" ADD CONSTRAINT "PledgeLeader_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row level security: on, no policies, like every other table.
ALTER TABLE "PledgeLeader" ENABLE ROW LEVEL SECURITY;

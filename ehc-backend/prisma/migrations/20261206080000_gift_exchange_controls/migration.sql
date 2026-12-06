CREATE TABLE "GiftExchangeControl" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "targetDate" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedBy" TEXT,
    CONSTRAINT "GiftExchangeControl_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GiftExchangeControl_tenantId_key" ON "GiftExchangeControl"("tenantId");

ALTER TABLE "GiftExchangeControl"
    ADD CONSTRAINT "GiftExchangeControl_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- No rows: until an admin starts, adjusts or shuffles, the default date applies.

-- Deploy through prisma migrate deploy only.
-- Gift exchange pairing: when the countdown ends a draw is made automatically (a
-- one-way circle per group: gift exchange only, and gift exchange + picnic). Admins
-- review, reshuffle or change pairs, then approve; members then see who they buy for.
-- Adds two enums and two tables only.

CREATE TYPE "GiftDrawStatus" AS ENUM ('DRAFT', 'APPROVED');
CREATE TYPE "GiftPairGroup" AS ENUM ('GIFT_ONLY', 'PICNIC');

CREATE TABLE "GiftExchangeDraw" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "targetDate" TIMESTAMP(3) NOT NULL,
    "status" "GiftDrawStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GiftExchangeDraw_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GiftExchangeDraw_tenantId_targetDate_key" ON "GiftExchangeDraw"("tenantId", "targetDate");

CREATE TABLE "GiftExchangePair" (
    "id" TEXT NOT NULL,
    "drawId" TEXT NOT NULL,
    "group" "GiftPairGroup" NOT NULL,
    "giverId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    CONSTRAINT "GiftExchangePair_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GiftExchangePair_drawId_giverId_key" ON "GiftExchangePair"("drawId", "giverId");
CREATE INDEX "GiftExchangePair_drawId_receiverId_idx" ON "GiftExchangePair"("drawId", "receiverId");

ALTER TABLE "GiftExchangePair" ADD CONSTRAINT "GiftExchangePair_drawId_fkey"
    FOREIGN KEY ("drawId") REFERENCES "GiftExchangeDraw"("id") ON DELETE CASCADE ON UPDATE CASCADE;

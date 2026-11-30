-- Deploy through prisma migrate deploy only.
-- Care check-ins: a leader's logged conversation with a member or visitor.
-- Additive: a new table, no existing row changes.

-- CreateTable
CREATE TABLE "CareCheckIn" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "subjectKind" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "mood" TEXT NOT NULL,
    "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" TEXT NOT NULL,
    "needsFollowUp" BOOLEAN NOT NULL DEFAULT false,
    "contactedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CareCheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CareCheckIn_tenantId_contactedAt_idx" ON "CareCheckIn"("tenantId", "contactedAt");

-- CreateIndex
CREATE INDEX "CareCheckIn_tenantId_subjectKind_subjectId_idx" ON "CareCheckIn"("tenantId", "subjectKind", "subjectId");

-- CreateIndex
CREATE INDEX "CareCheckIn_tenantId_authorId_idx" ON "CareCheckIn"("tenantId", "authorId");

-- AddForeignKey
ALTER TABLE "CareCheckIn" ADD CONSTRAINT "CareCheckIn_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

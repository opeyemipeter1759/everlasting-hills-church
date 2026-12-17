-- A bank statement or receipt a leader attaches to a transfer they record.
-- The file lives in the private "pledge-statements" storage bucket; this is its key.
ALTER TABLE "LeaderPledgePayment" ADD COLUMN "statementPath" TEXT;

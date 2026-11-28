
ALTER TABLE "CopyTradingWalletTransaction"
ADD COLUMN IF NOT EXISTS "adminId" TEXT;

CREATE INDEX IF NOT EXISTS "CopyTradingWalletTransaction_adminId_idx"
ON "CopyTradingWalletTransaction"("adminId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'CopyTradingWalletTransaction_adminId_fkey'
  ) THEN
    ALTER TABLE "CopyTradingWalletTransaction"
    ADD CONSTRAINT "CopyTradingWalletTransaction_adminId_fkey"
    FOREIGN KEY ("adminId")
    REFERENCES "User"("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
  END IF;
END $$;

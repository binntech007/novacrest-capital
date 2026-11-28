-- CreateEnum
CREATE TYPE "CopyTradingWalletTransactionType" AS ENUM ('FUNDING', 'REFUND', 'PROFIT', 'LOSS', 'WITHDRAWAL');

-- AlterTable
ALTER TABLE "CopyRelation" ADD COLUMN     "traderIdentifier" TEXT,
ALTER COLUMN "masterTraderId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "CopyTradingWallet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "balance" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CopyTradingWallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CopyTradingWalletTransaction" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "copyRelationId" TEXT,
    "amount" DECIMAL(20,2) NOT NULL,
    "type" "CopyTradingWalletTransactionType" NOT NULL,
    "description" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CopyTradingWalletTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CopyTradingWallet_userId_key" ON "CopyTradingWallet"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CopyTradingWalletTransaction_reference_key" ON "CopyTradingWalletTransaction"("reference");

-- CreateIndex
CREATE INDEX "CopyTradingWalletTransaction_walletId_createdAt_idx" ON "CopyTradingWalletTransaction"("walletId", "createdAt");

-- CreateIndex
CREATE INDEX "CopyTradingWalletTransaction_copyRelationId_idx" ON "CopyTradingWalletTransaction"("copyRelationId");

-- CreateIndex
CREATE INDEX "CopyRelation_investorId_traderIdentifier_idx" ON "CopyRelation"("investorId", "traderIdentifier");

-- CreateIndex
CREATE INDEX "CopyRelation_traderIdentifier_idx" ON "CopyRelation"("traderIdentifier");

-- AddForeignKey
ALTER TABLE "CopyTradingWallet" ADD CONSTRAINT "CopyTradingWallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CopyTradingWalletTransaction" ADD CONSTRAINT "CopyTradingWalletTransaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "CopyTradingWallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CopyTradingWalletTransaction" ADD CONSTRAINT "CopyTradingWalletTransaction_copyRelationId_fkey" FOREIGN KEY ("copyRelationId") REFERENCES "CopyRelation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

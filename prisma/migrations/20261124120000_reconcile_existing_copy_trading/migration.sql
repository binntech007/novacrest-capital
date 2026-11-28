
-- Reconcile Copy Trading structures that already exist
-- in the production database.
--
-- This migration is intended to be marked as applied
-- on the existing database, not executed against it.

-- Add the existing TRADER role to the Role enum.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'TRADER';

-- Create the existing CopyStatus enum.
CREATE TYPE "CopyStatus" AS ENUM (
    'PENDING_APPROVAL',
    'ACTIVE',
    'PAUSED',
    'REJECTED',
    'TERMINATED'
);

-- Recreate the existing CopyRelation table definition
-- for fresh databases.
CREATE TABLE "CopyRelation" (
    "id" TEXT NOT NULL,
    "investorId" TEXT NOT NULL,
    "masterTraderId" TEXT NOT NULL,
    "allocatedAmount" DECIMAL(20,2) NOT NULL,
    "stopLossPercentage" DECIMAL(5,2) NOT NULL DEFAULT 20.00,
    "status" "CopyStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CopyRelation_pkey" PRIMARY KEY ("id")
);

-- Existing indexes.
CREATE INDEX "CopyRelation_investorId_idx"
ON "CopyRelation"("investorId");

CREATE INDEX "CopyRelation_masterTraderId_idx"
ON "CopyRelation"("masterTraderId");

CREATE INDEX "CopyRelation_status_idx"
ON "CopyRelation"("status");

CREATE UNIQUE INDEX "CopyRelation_investorId_masterTraderId_key"
ON "CopyRelation"("investorId", "masterTraderId");

-- Existing foreign keys.
ALTER TABLE "CopyRelation"
ADD CONSTRAINT "CopyRelation_investorId_fkey"
FOREIGN KEY ("investorId")
REFERENCES "User"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;

ALTER TABLE "CopyRelation"
ADD CONSTRAINT "CopyRelation_masterTraderId_fkey"
FOREIGN KEY ("masterTraderId")
REFERENCES "User"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;

-- 1. User tokenVersion for immediate JWT revocation on logout/suspension/role change
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- Drop redundant non-unique index on @unique columns
DROP INDEX IF EXISTS "User_phoneNumber_idx";
DROP INDEX IF EXISTS "PaymentTransaction_authority_idx";

-- 2. Safely deduplicate any duplicate (productId, userId) product reviews before adding unique constraint
DELETE FROM "Review" a
USING "Review" b
WHERE a."productId" IS NOT NULL
  AND a."productId" = b."productId"
  AND a."userId" = b."userId"
  AND (
    a."createdAt" < b."createdAt"
    OR (a."createdAt" = b."createdAt" AND a."id" < b."id")
  );

CREATE UNIQUE INDEX IF NOT EXISTS "Review_productId_userId_key" ON "Review"("productId", "userId");

-- 3. Composite performance & expiry-job indexes
CREATE INDEX IF NOT EXISTS "User_createdAt_idx" ON "User"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "StockAlert_notifiedAt_createdAt_idx" ON "StockAlert"("notifiedAt", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Order_status_paymentStatus_createdAt_idx" ON "Order"("status", "paymentStatus", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_paymentStatus_createdAt_idx" ON "Order"("paymentStatus", "createdAt");
CREATE INDEX IF NOT EXISTS "ContactMessage_isRead_createdAt_idx" ON "ContactMessage"("isRead", "createdAt" DESC);

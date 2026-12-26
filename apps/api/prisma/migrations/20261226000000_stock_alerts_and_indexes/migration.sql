-- CreateTable: StockAlert (Back-in-stock SMS notifications)
CREATE TABLE IF NOT EXISTS "StockAlert" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "phoneNumber" TEXT NOT NULL,
  "notifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "StockAlert_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StockAlert_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "StockAlert_productId_phoneNumber_key" ON "StockAlert"("productId", "phoneNumber");
CREATE INDEX IF NOT EXISTS "StockAlert_productId_notifiedAt_idx" ON "StockAlert"("productId", "notifiedAt");
CREATE INDEX IF NOT EXISTS "StockAlert_createdAt_idx" ON "StockAlert"("createdAt" DESC);

-- Composite performance indexes
CREATE INDEX IF NOT EXISTS "OTP_phoneNumber_createdAt_idx" ON "OTP"("phoneNumber", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "OTP_phoneNumber_used_expiresAt_idx" ON "OTP"("phoneNumber", "used", "expiresAt");
CREATE INDEX IF NOT EXISTS "Product_isActive_stock_idx" ON "Product"("isActive", "stock");
CREATE INDEX IF NOT EXISTS "Review_isApproved_createdAt_idx" ON "Review"("isApproved", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Order_status_createdAt_idx" ON "Order"("status", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Order_couponCode_idx" ON "Order"("couponCode");
CREATE INDEX IF NOT EXISTS "PaymentTransaction_orderId_createdAt_idx" ON "PaymentTransaction"("orderId", "createdAt" DESC);

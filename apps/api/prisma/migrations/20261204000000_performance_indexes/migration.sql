-- Performance indexes for storefront catalog filters, Sepidar SKU sync,
-- product detail approved reviews, article feeds, and user/admin order lists.

CREATE INDEX IF NOT EXISTS "Product_sku_idx" ON "Product"("sku");
CREATE INDEX IF NOT EXISTS "Product_isActive_category_idx" ON "Product"("isActive", "category");
CREATE INDEX IF NOT EXISTS "Product_isActive_brand_idx" ON "Product"("isActive", "brand");
CREATE INDEX IF NOT EXISTS "Product_isActive_featured_idx" ON "Product"("isActive", "featured");
CREATE INDEX IF NOT EXISTS "Product_isActive_createdAt_idx" ON "Product"("isActive", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "Article_isActive_publishedAt_idx" ON "Article"("isActive", "publishedAt" DESC);

CREATE INDEX IF NOT EXISTS "Review_productId_isApproved_createdAt_idx" ON "Review"("productId", "isApproved", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Order_createdAt_idx" ON "Order"("createdAt" DESC);

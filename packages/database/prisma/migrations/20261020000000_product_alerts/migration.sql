-- Alertes « retour en stock » et « baisse de prix » des boutiques.

CREATE TABLE "ProductAlert" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "basePrice" INTEGER NOT NULL,
    "targetPrice" INTEGER,
    "siteOrigin" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifiedAt" TIMESTAMP(3),
    CONSTRAINT "ProductAlert_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProductAlert_shape_check" CHECK (
      "type" IN ('stock', 'price')
      AND "status" IN ('active', 'notified', 'canceled')
      AND char_length("email") BETWEEN 3 AND 254
      AND "basePrice" >= 0
      AND ("targetPrice" IS NULL OR ("type" = 'price' AND "targetPrice" > 0 AND "targetPrice" < "basePrice"))
      AND char_length("siteOrigin") <= 300
    )
);
CREATE UNIQUE INDEX "ProductAlert_token_key" ON "ProductAlert"("token");
CREATE UNIQUE INDEX "ProductAlert_tenantId_productId_type_email_key" ON "ProductAlert"("tenantId", "productId", "type", "email");
CREATE INDEX "ProductAlert_tenantId_status_idx" ON "ProductAlert"("tenantId", "status");
CREATE INDEX "ProductAlert_status_productId_idx" ON "ProductAlert"("status", "productId");
ALTER TABLE "ProductAlert" ADD CONSTRAINT "ProductAlert_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductAlert" ADD CONSTRAINT "ProductAlert_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductAlert" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductAlert" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "ProductAlert" USING (yamacommerce_tenant_isolation_check("tenantId")) WITH CHECK (yamacommerce_tenant_isolation_check("tenantId"));

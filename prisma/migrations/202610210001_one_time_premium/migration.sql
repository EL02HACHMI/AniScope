ALTER TABLE "User" ADD COLUMN "premiumPurchasedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "premiumPaymentIntentId" TEXT;
CREATE UNIQUE INDEX "User_premiumPaymentIntentId_key" ON "User"("premiumPaymentIntentId");

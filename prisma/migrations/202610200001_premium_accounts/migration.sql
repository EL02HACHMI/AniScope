ALTER TABLE "User" ADD COLUMN "stripeCustomerId" TEXT;
CREATE UNIQUE INDEX "User_stripeCustomerId_key" ON "User"("stripeCustomerId");
CREATE TABLE "BillingCheckout" (
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "sessionId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BillingCheckout_pkey" PRIMARY KEY ("userId")
);
CREATE UNIQUE INDEX "BillingCheckout_token_key" ON "BillingCheckout"("token");
CREATE UNIQUE INDEX "BillingCheckout_sessionId_key" ON "BillingCheckout"("sessionId");
CREATE INDEX "BillingCheckout_expiresAt_idx" ON "BillingCheckout"("expiresAt");
ALTER TABLE "BillingCheckout" ADD CONSTRAINT "BillingCheckout_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

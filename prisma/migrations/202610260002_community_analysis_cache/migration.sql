CREATE TABLE "CommunityAnalysisCache" (
  "animeId" TEXT NOT NULL,
  "contextHash" TEXT NOT NULL,
  "inputHash" TEXT NOT NULL,
  "report" JSONB NOT NULL,
  "generatedAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunityAnalysisCache_pkey" PRIMARY KEY ("animeId")
);

CREATE INDEX "CommunityAnalysisCache_expiresAt_idx" ON "CommunityAnalysisCache"("expiresAt");

CREATE TABLE "AnimeThemeCache" (
  "key" TEXT NOT NULL,
  "posterUrl" TEXT NOT NULL,
  "palette" JSONB NOT NULL,
  "generatedAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AnimeThemeCache_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "AnimeThemeCache_expiresAt_idx" ON "AnimeThemeCache"("expiresAt");

-- CreateTable
CREATE TABLE "DemandSnapshot" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "image" TEXT,
    "priceUsd" DECIMAL(12,2),
    "volume" INTEGER,
    "rating" DECIMAL(3,2),
    "reviews" INTEGER,
    "category" TEXT,
    "keyword" TEXT,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DemandSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchQuery" (
    "id" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "results" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchQuery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DemandSnapshot_supplierId_externalId_capturedAt_idx" ON "DemandSnapshot"("supplierId", "externalId", "capturedAt");

-- CreateIndex
CREATE INDEX "DemandSnapshot_capturedAt_idx" ON "DemandSnapshot"("capturedAt");

-- CreateIndex
CREATE INDEX "SearchQuery_createdAt_idx" ON "SearchQuery"("createdAt");

-- CreateIndex
CREATE INDEX "SearchQuery_term_idx" ON "SearchQuery"("term");


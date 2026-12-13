CREATE TABLE "SitePhoto" (
    "id" TEXT NOT NULL,
    "alt" TEXT,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "photoKey" TEXT,
    "photoType" TEXT,
    "photoBytes" INTEGER,
    CONSTRAINT "SitePhoto_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SitePhoto_photoKey_key" ON "SitePhoto"("photoKey");

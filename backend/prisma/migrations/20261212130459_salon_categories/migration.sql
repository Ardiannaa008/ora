-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Salon" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Skopje',
    "logoUrl" TEXT,
    "coverPhotoUrl" TEXT,
    "primaryColor" TEXT,
    "accentColor" TEXT,
    "description" TEXT,
    "categories" TEXT NOT NULL DEFAULT '',
    "instagram" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "chatbotEnabled" BOOLEAN NOT NULL DEFAULT true,
    "cancelWindowHours" INTEGER NOT NULL DEFAULT 24,
    "bufferMinutes" INTEGER NOT NULL DEFAULT 10,
    "maxDaysAhead" INTEGER NOT NULL DEFAULT 60,
    "minHoursAhead" INTEGER NOT NULL DEFAULT 1,
    "maxUpcomingPerClient" INTEGER NOT NULL DEFAULT 3,
    "noShowLimit" INTEGER NOT NULL DEFAULT 2,
    "plan" TEXT NOT NULL DEFAULT 'start',
    "subscriptionStatus" TEXT NOT NULL DEFAULT 'trial',
    "trialEndsAt" DATETIME,
    "paidUntil" DATETIME,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Salon" ("accentColor", "address", "bufferMinutes", "cancelWindowHours", "chatbotEnabled", "city", "coverPhotoUrl", "createdAt", "deletedAt", "description", "email", "id", "instagram", "logoUrl", "maxDaysAhead", "maxUpcomingPerClient", "minHoursAhead", "name", "noShowLimit", "paidUntil", "phone", "plan", "primaryColor", "published", "slug", "subscriptionStatus", "timezone", "trialEndsAt", "updatedAt") SELECT "accentColor", "address", "bufferMinutes", "cancelWindowHours", "chatbotEnabled", "city", "coverPhotoUrl", "createdAt", "deletedAt", "description", "email", "id", "instagram", "logoUrl", "maxDaysAhead", "maxUpcomingPerClient", "minHoursAhead", "name", "noShowLimit", "paidUntil", "phone", "plan", "primaryColor", "published", "slug", "subscriptionStatus", "timezone", "trialEndsAt", "updatedAt" FROM "Salon";
DROP TABLE "Salon";
ALTER TABLE "new_Salon" RENAME TO "Salon";
CREATE UNIQUE INDEX "Salon_slug_key" ON "Salon"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateTable
CREATE TABLE "Faq" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "salonId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Faq_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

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
INSERT INTO "new_Salon" ("accentColor", "address", "bufferMinutes", "cancelWindowHours", "city", "coverPhotoUrl", "createdAt", "deletedAt", "email", "id", "logoUrl", "maxDaysAhead", "maxUpcomingPerClient", "minHoursAhead", "name", "noShowLimit", "paidUntil", "phone", "plan", "primaryColor", "slug", "subscriptionStatus", "trialEndsAt", "updatedAt") SELECT "accentColor", "address", "bufferMinutes", "cancelWindowHours", "city", "coverPhotoUrl", "createdAt", "deletedAt", "email", "id", "logoUrl", "maxDaysAhead", "maxUpcomingPerClient", "minHoursAhead", "name", "noShowLimit", "paidUntil", "phone", "plan", "primaryColor", "slug", "subscriptionStatus", "trialEndsAt", "updatedAt" FROM "Salon";
DROP TABLE "Salon";
ALTER TABLE "new_Salon" RENAME TO "Salon";
CREATE UNIQUE INDEX "Salon_slug_key" ON "Salon"("slug");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "salonId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "passwordHash" TEXT,
    "phone" TEXT,
    "role" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("active", "createdAt", "email", "id", "name", "phone", "role", "salonId", "updatedAt") SELECT "active", "createdAt", "email", "id", "name", "phone", "role", "salonId", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_salonId_idx" ON "User"("salonId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Faq_salonId_idx" ON "Faq"("salonId");

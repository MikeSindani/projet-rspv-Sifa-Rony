-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "eventType" TEXT NOT NULL DEFAULT 'wedding',
    "template" TEXT NOT NULL DEFAULT 'classic',
    "settings" TEXT NOT NULL DEFAULT '{}',
    "rsvpQuestions" TEXT NOT NULL DEFAULT '[]',
    "ownerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Event_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Event" ("createdAt", "id", "name", "ownerId", "rsvpQuestions", "settings", "slug", "template", "updatedAt") SELECT "createdAt", "id", "name", "ownerId", "rsvpQuestions", "settings", "slug", "template", "updatedAt" FROM "Event";
DROP TABLE "Event";
ALTER TABLE "new_Event" RENAME TO "Event";
CREATE UNIQUE INDEX "Event_slug_key" ON "Event"("slug");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'ORGANIZER',
    "maxEvents" INTEGER NOT NULL DEFAULT 1,
    "accessStatus" TEXT NOT NULL DEFAULT 'ACTIVE',
    "manualPaymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "manualPaymentNote" TEXT NOT NULL DEFAULT '',
    "manualAccessUntil" DATETIME
);
INSERT INTO "new_User" ("accessStatus", "createdAt", "email", "emailVerified", "id", "image", "manualAccessUntil", "manualPaymentStatus", "name", "updatedAt") SELECT "accessStatus", "createdAt", "email", "emailVerified", "id", "image", "manualAccessUntil", "manualPaymentStatus", "name", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

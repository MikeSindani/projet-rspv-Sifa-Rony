-- CreateTable
CREATE TABLE "EventStage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'custom',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "date" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL DEFAULT '',
    "venue" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "dressCode" TEXT NOT NULL DEFAULT '',
    "decor" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EventStage_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InvitationTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "preview" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "baseSettings" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "TemplateAccess" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    CONSTRAINT "TemplateAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TemplateAccess_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "InvitationTemplate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "template" TEXT NOT NULL DEFAULT 'classic',
    "settings" TEXT NOT NULL DEFAULT '{}',
    "rsvpQuestions" TEXT NOT NULL DEFAULT '[]',
    "ownerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Event_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Event" ("createdAt", "id", "name", "ownerId", "settings", "slug", "template", "updatedAt") SELECT "createdAt", "id", "name", "ownerId", "settings", "slug", "template", "updatedAt" FROM "Event";
DROP TABLE "Event";
ALTER TABLE "new_Event" RENAME TO "Event";
CREATE UNIQUE INDEX "Event_slug_key" ON "Event"("slug");
CREATE TABLE "new_RSVPResponse" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "personId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "attendingEvents" TEXT NOT NULL DEFAULT '[]',
    "customAnswers" TEXT NOT NULL DEFAULT '{}',
    "dietaryPreference" TEXT,
    "allergies" TEXT,
    "drinkPreference" TEXT,
    "message" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RSVPResponse_personId_fkey" FOREIGN KEY ("personId") REFERENCES "InvitedPerson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_RSVPResponse" ("allergies", "attendingEvents", "dietaryPreference", "drinkPreference", "id", "message", "personId", "status", "updatedAt") SELECT "allergies", "attendingEvents", "dietaryPreference", "drinkPreference", "id", "message", "personId", "status", "updatedAt" FROM "RSVPResponse";
DROP TABLE "RSVPResponse";
ALTER TABLE "new_RSVPResponse" RENAME TO "RSVPResponse";
CREATE UNIQUE INDEX "RSVPResponse_personId_key" ON "RSVPResponse"("personId");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "accessStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "manualPaymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "manualAccessUntil" DATETIME
);
INSERT INTO "new_User" ("createdAt", "email", "emailVerified", "id", "image", "name", "updatedAt") SELECT "createdAt", "email", "emailVerified", "id", "image", "name", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "EventStage_eventId_position_idx" ON "EventStage"("eventId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "InvitationTemplate_slug_key" ON "InvitationTemplate"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "TemplateAccess_userId_templateId_key" ON "TemplateAccess"("userId", "templateId");

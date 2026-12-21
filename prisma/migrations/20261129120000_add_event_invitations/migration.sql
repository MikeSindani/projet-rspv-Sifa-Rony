CREATE TABLE "Invitation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "template" TEXT NOT NULL DEFAULT 'classic',
  "settings" TEXT NOT NULL DEFAULT '{}',
  "eventId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Invitation_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "Invitation" ("id", "name", "template", "settings", "eventId", "updatedAt")
SELECT "id", 'Invitation principale', "template", "settings", "id", CURRENT_TIMESTAMP FROM "Event";

ALTER TABLE "InvitationGroup" ADD COLUMN "invitationId" TEXT REFERENCES "Invitation" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
UPDATE "InvitationGroup" SET "invitationId" = "eventId";
CREATE INDEX "Invitation_eventId_createdAt_idx" ON "Invitation"("eventId", "createdAt");
CREATE INDEX "InvitationGroup_invitationId_idx" ON "InvitationGroup"("invitationId");


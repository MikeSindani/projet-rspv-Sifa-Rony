ALTER TABLE "InvitedPerson" ADD COLUMN "table" TEXT;

UPDATE "InvitedPerson" AS p
SET "table" = g."table"
FROM "InvitationGroup" AS g
WHERE p."groupId" = g."id" AND g."table" IS NOT NULL;

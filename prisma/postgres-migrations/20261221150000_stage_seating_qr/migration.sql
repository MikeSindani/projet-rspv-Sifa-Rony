ALTER TABLE "EventStage" ADD COLUMN "requiresQr" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "EventStage" ADD COLUMN "usesTables" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "StageSeat" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    CONSTRAINT "StageSeat_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StageSeat_personId_stageId_key" ON "StageSeat"("personId", "stageId");
CREATE INDEX "StageSeat_stageId_label_idx" ON "StageSeat"("stageId", "label");
ALTER TABLE "StageSeat" ADD CONSTRAINT "StageSeat_personId_fkey" FOREIGN KEY ("personId") REFERENCES "InvitedPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StageSeat" ADD CONSTRAINT "StageSeat_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "EventStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve existing attendance and table assignments on the first ceremony.
UPDATE "EventStage" SET "requiresQr" = true
WHERE "id" IN (SELECT "stageId" FROM "StageAttendance");
WITH first_stage AS (
  SELECT DISTINCT ON ("eventId") "id", "eventId" FROM "EventStage"
  ORDER BY "eventId", "position", "id"
)
UPDATE "EventStage" s SET "requiresQr" = true FROM first_stage f
WHERE s."id" = f."id"
AND NOT EXISTS (SELECT 1 FROM "EventStage" x WHERE x."eventId" = f."eventId" AND x."requiresQr");
WITH first_stage AS (
  SELECT DISTINCT ON ("eventId") "id", "eventId" FROM "EventStage"
  ORDER BY "eventId", "position", "id"
)
INSERT INTO "StageSeat" ("id", "personId", "stageId", "label")
SELECT 'legacy_' || p."id" || '_' || f."id", p."id", f."id", trim(COALESCE(NULLIF(trim(p."table"), ''), g."table"))
FROM "InvitedPerson" p JOIN "InvitationGroup" g ON g."id" = p."groupId"
JOIN first_stage f ON f."eventId" = g."eventId"
WHERE COALESCE(NULLIF(trim(p."table"), ''), NULLIF(trim(g."table"), '')) IS NOT NULL;
UPDATE "EventStage" SET "usesTables" = true WHERE "id" IN (SELECT "stageId" FROM "StageSeat");

ALTER TABLE "EventStage" ADD COLUMN "themeImage" TEXT NOT NULL DEFAULT '';
CREATE TABLE "StageAttendance" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StageAttendance_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StageAttendance_personId_stageId_key" ON "StageAttendance"("personId", "stageId");
CREATE INDEX "StageAttendance_stageId_scannedAt_idx" ON "StageAttendance"("stageId", "scannedAt");
ALTER TABLE "StageAttendance" ADD CONSTRAINT "StageAttendance_personId_fkey" FOREIGN KEY ("personId") REFERENCES "InvitedPerson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StageAttendance" ADD CONSTRAINT "StageAttendance_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "EventStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

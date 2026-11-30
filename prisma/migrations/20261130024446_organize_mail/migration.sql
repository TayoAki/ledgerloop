-- AlterTable
ALTER TABLE "Firm" ADD COLUMN     "mailSyncedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "MailThread" (
    "firmId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "people" TEXT[],
    "lastAt" TIMESTAMP(3) NOT NULL,
    "recordId" TEXT,
    "filedBy" TEXT,

    CONSTRAINT "MailThread_pkey" PRIMARY KEY ("firmId","threadId")
);

-- CreateTable
CREATE TABLE "RecordKey" (
    "firmId" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecordKey_pkey" PRIMARY KEY ("firmId","key","recordId")
);

-- CreateTable
CREATE TABLE "Placement" (
    "firmId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "target" TEXT,
    "setBy" TEXT NOT NULL,
    "setAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Placement_pkey" PRIMARY KEY ("firmId","subject","kind")
);

-- CreateTable
CREATE TABLE "OrganizeScan" (
    "id" TEXT NOT NULL,
    "firmId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "proposals" JSONB NOT NULL DEFAULT '[]',
    "known" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrganizeScan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "firmId" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" JSONB NOT NULL DEFAULT '{}',
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MailThread_firmId_recordId_idx" ON "MailThread"("firmId", "recordId");

-- CreateIndex
CREATE INDEX "RecordKey_firmId_recordId_idx" ON "RecordKey"("firmId", "recordId");

-- CreateIndex
CREATE INDEX "OrganizeScan_firmId_startedAt_idx" ON "OrganizeScan"("firmId", "startedAt");

-- CreateIndex
CREATE INDEX "AuditEvent_firmId_at_idx" ON "AuditEvent"("firmId", "at");

-- AddForeignKey
ALTER TABLE "MailThread" ADD CONSTRAINT "MailThread_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecordKey" ADD CONSTRAINT "RecordKey_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Placement" ADD CONSTRAINT "Placement_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizeScan" ADD CONSTRAINT "OrganizeScan_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

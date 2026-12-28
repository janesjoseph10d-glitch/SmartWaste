-- Shared rate-limit counters, so limits hold across server instances.
CREATE TABLE "rate_limits" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "reset_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("key")
);
ALTER TABLE "rate_limits" ENABLE ROW LEVEL SECURITY;

-- CreateIndex
CREATE INDEX "password_resets_user_id_idx" ON "password_resets"("user_id");

-- CreateIndex
CREATE INDEX "reports_citizen_id_created_at_idx" ON "reports"("citizen_id", "created_at");

-- CreateIndex
CREATE INDEX "reports_duplicate_of_id_idx" ON "reports"("duplicate_of_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_id_idx" ON "audit_logs"("entity_type", "id");

-- A report has at most one task under way. Prisma's schema cannot describe a partial index, so it is only here.
CREATE UNIQUE INDEX "tasks_one_active_per_report" ON "tasks"("report_id") WHERE "is_current" AND "task_status" IN ('ASSIGNED', 'IN_PROGRESS');

-- CreateIndex
CREATE INDEX "members_member_status_updated_at_created_at_idx" ON "members"("member_status", "updated_at", "created_at");

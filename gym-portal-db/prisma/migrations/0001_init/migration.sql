-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('super_admin', 'admin');

-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('active', 'expired', 'inactive');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('unpaid', 'paid');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('cash', 'upi', 'other');

-- CreateEnum
CREATE TYPE "DurationUnit" AS ENUM ('days', 'months');

-- CreateTable
CREATE TABLE "admin_profiles" (
    "id" UUID NOT NULL,
    "auth_user_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'admin',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admin_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_plans" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "duration_value" INTEGER NOT NULL,
    "duration_unit" "DurationUnit" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "membership_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "members" (
    "id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT,
    "mobile_number" TEXT NOT NULL,
    "profile_image_key" TEXT,
    "member_status" "MemberStatus" NOT NULL DEFAULT 'active',
    "plan_id" UUID,
    "membership_start_date" DATE,
    "membership_expiry_date" DATE,
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'unpaid',
    "payment_method" "PaymentMethod",
    "payment_date" DATE,
    "approved_by" UUID,
    "approved_at" TIMESTAMP(3),
    "inactive_since" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_activity_logs" (
    "id" UUID NOT NULL,
    "admin_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "details" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_profiles_auth_user_id_key" ON "admin_profiles"("auth_user_id");
CREATE UNIQUE INDEX "admin_profiles_email_key" ON "admin_profiles"("email");
CREATE INDEX "admin_profiles_role_is_active_idx" ON "admin_profiles"("role", "is_active");
CREATE INDEX "membership_plans_is_active_idx" ON "membership_plans"("is_active");
CREATE UNIQUE INDEX "members_mobile_number_key" ON "members"("mobile_number");
CREATE INDEX "members_member_status_idx" ON "members"("member_status");
CREATE INDEX "members_member_status_membership_expiry_date_idx" ON "members"("member_status", "membership_expiry_date");
CREATE INDEX "members_member_status_inactive_since_idx" ON "members"("member_status", "inactive_since");
CREATE INDEX "members_full_name_idx" ON "members"("full_name");
CREATE INDEX "members_email_idx" ON "members"("email");
CREATE INDEX "admin_activity_logs_admin_id_created_at_idx" ON "admin_activity_logs"("admin_id", "created_at");
CREATE INDEX "admin_activity_logs_entity_type_created_at_idx" ON "admin_activity_logs"("entity_type", "created_at");

-- AddForeignKey
ALTER TABLE "members" ADD CONSTRAINT "members_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "membership_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "members" ADD CONSTRAINT "members_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "admin_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "admin_activity_logs" ADD CONSTRAINT "admin_activity_logs_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admin_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enable Row Level Security (default-deny for public Data API; Prisma database role bypasses RLS)
ALTER TABLE "admin_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "membership_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admin_activity_logs" ENABLE ROW LEVEL SECURITY;

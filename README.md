# Gym Portal — Standalone Membership Management System

A production-ready, standalone Gym Membership Management Portal built with **Next.js App Router (JavaScript ES6+)**, **Tailwind CSS**, **Prisma ORM + PostgreSQL**, **Supabase Auth**, and **Cloudflare R2** private photo storage.

Designed for gyms that manage walk-in registrations, renewals, and member lifecycles directly from the front desk without a public website.

---

## Repository Structure

```text
gym-portal/
├── gym-portal-db/            # Centralized Prisma schema, migrations, client & domain utilities
│   ├── prisma/
│   │   ├── schema.prisma     # 4 core tables (admin_profiles, membership_plans, members, admin_activity_logs)
│   │   ├── migrations/       # Version-controlled SQL migrations (0001_init with RLS enabled)
│   │   └── seed.js           # Starter membership plans seed
│   ├── src/                  # Prisma singleton, Asia/Kolkata calendar math, E.164 phone, Zod, image compressor
│   ├── tests/                # Unit tests for dates & phone normalization
│   └── docs/DATABASE.md      # Database backup, restore & provider migration guide
│
├── gym-management-portal/    # Next.js 15 App Router Admin Portal
│   ├── app/                  # Overview, Active/Expired/Inactive Members, Plans, Settings, Login, API & Cron routes
│   ├── components/           # AdminShell, MembersManager, AddMemberModal, MembershipDatesSelector, PlansManager, SettingsManager
│   ├── lib/                  # Isolated Supabase Auth adapter, RBAC guards, R2 presign/delete, audit logger
│   ├── services/             # Dashboard, Member, Catalog, Lifecycle, and Retention services
│   ├── scripts/              # provision-admin.js (create/reset admin) & run-maintenance.js (CLI cron runner)
│   ├── tests/                # Portal architecture & schema validation tests
│   └── vercel.json           # Daily Vercel Cron schedules
│
└── PRODUCTION_GUIDE.md       # Step-by-step client onboarding, credentials & Vercel deployment guide
```

---

## Core Capabilities

- **Direct Member Management**: Add walk-in active members from **Active Members → Add Member** with live camera capture or gallery upload (auto-compressed client-side to `<= 500 KB`), editable start date, auto-calculated plan expiry date, and Cash/UPI/Other payment tracking.
- **Lifecycle Automation (`Asia/Kolkata`)**:
  - `active` → `expired` automatically once `membership_expiry_date` passes.
  - `expired` → `inactive` automatically after a **30-calendar-day grace period** (stamping `inactive_since`).
  - **6-Month Data Retention Purge**: Permanently deletes members who stay `inactive` for 6 months along with their private R2 photographs, logging only privacy-safe aggregate counts.
- **Security & Portability**:
  - Server-side session verification & RBAC (`super_admin` and `admin`) isolated inside `lib/auth/`.
  - Default-deny Row Level Security enabled on all 4 tables; standard PostgreSQL types with `DATABASE_URL` + `DIRECT_URL` portability across Supabase, Neon, AWS RDS, Railway, or self-hosted PostgreSQL.
  - Private Cloudflare R2 bucket with short-lived signed GET URLs for member photos.

---

## Quick Local Setup

For complete client account creation, API key instructions, and Vercel deployment, follow **[PRODUCTION_GUIDE.md](PRODUCTION_GUIDE.md)**.

```powershell
# 1. Create env files
Copy-Item gym-portal-db\.env.example gym-portal-db\.env
Copy-Item gym-management-portal\.env.example gym-management-portal\.env.local
# (Fill in database, Supabase, Cloudflare R2, and CRON_SECRET values)

# 2. Initialize database
cd gym-portal-db
npm install
npm run db:generate
npm run db:migrate:deploy
npm run db:seed

# 3. Install portal & provision first super_admin
cd ..\gym-management-portal
npm install
npm run admin:provision -- --email "owner@gym.com" --name "Owner" --role super_admin --password "StrongPassword123!"

# 4. Run development server (http://localhost:3001)
npm run dev
```

---

## Running Tests

```powershell
cd C:\Users\HP\Desktop\Github\gym-portal\gym-portal-db && npm test
cd C:\Users\HP\Desktop\Github\gym-portal\gym-management-portal && npm test
```

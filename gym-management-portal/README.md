# Gym Management Portal

Standalone Next.js App Router administration and membership management portal paired with its dedicated `gym-portal-db` Prisma package (`admin_profiles`, `membership_plans`, `members`, `admin_activity_logs`).

## Repository Structure
- `gym-portal-db/` — Dedicated Prisma schema, migrations (`0001_init` with default-deny RLS), client generator, calendar-date/E.164/validation/image-compression helpers.
- `gym-management-portal/` — Private staff portal with Supabase Auth isolation, Cloudflare R2 private photo storage, direct walk-in member creation, renewals, and automated daily lifecycle + 6-month purge jobs.

## Setup & Deployment (New Client)
1. Copy `.env.example` to `.env` inside `gym-portal-db/` and `.env.example` to `.env.local` inside `gym-management-portal/`.
2. Initialize `gym-portal-db`:
   ```bash
   cd gym-portal-db
   npm install
   npm run db:generate
   npm run db:migrate:deploy
   npm run db:seed
   ```
3. Install & provision the first `super_admin` in `gym-management-portal`:
   ```bash
   cd gym-management-portal
   npm install
   npm run admin:provision -- --email "owner@gym.com" --name "Owner" --role super_admin --password "StrongPassword123!"
   ```
4. For Vercel deployment, set **Root Directory** to `gym-management-portal`, enable **"Include source files outside of the Root Directory"**, and set **Install Command** to:
   ```text
   npm --prefix ../gym-portal-db install --omit=dev && npm install
   ```

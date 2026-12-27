# Gym Portal Database (`gym-portal-db`)

Standalone, provider-portable PostgreSQL package for `gym-management-portal` containing the 4 core tables:
- `admin_profiles`
- `membership_plans`
- `members`
- `admin_activity_logs`

## Setup & Initialization
1. Copy `.env.example` to `.env` inside `gym-portal-db/` and set `DATABASE_URL` and `DIRECT_URL` from your PostgreSQL provider (Supabase, Neon, AWS RDS, Railway, or self-hosted).
2. Install, generate client, apply migrations, and optionally seed sample plans:
   ```bash
   npm install
   npm run db:validate
   npm run db:generate
   npm run db:migrate:deploy
   npm run db:seed
   ```

## Backup & Restore
```bash
pg_dump "$DIRECT_URL" --format=custom --no-owner --no-privileges --file="gym-portal-backup.dump"
pg_restore --dbname="$NEW_DIRECT_URL" --no-owner --no-privileges --clean --if-exists gym-portal-backup.dump
```

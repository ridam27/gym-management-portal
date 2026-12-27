# Production Deployment Guide — Gym Management Portal

Use this guide whenever onboarding a **new gym client**. Every external account (**GitHub**, **Supabase**, **Cloudflare**, and **Vercel**) is created using the **client's email address** so the client owns all infrastructure and billing.

> **Important Security Note Before Starting:**
> If you previously tested this folder locally with your own `.env` or `.env.local`, delete those files first and recreate fresh ones from `.env.example` using the **client's** new credentials. Never commit `.env` or `.env.local` to Git.

---

## Step 1: Create Local Env Files from Templates

Open PowerShell inside `C:\Users\HP\Desktop\Github\gym-portal` and run:

```powershell
Copy-Item gym-portal-db\.env.example gym-portal-db\.env -Force
Copy-Item gym-management-portal\.env.example gym-management-portal\.env.local -Force
```

Open both files side by side to paste keys as you create each client account below:
1. `gym-portal-db/.env` *(used for Prisma migrations & seeding)*
2. `gym-management-portal/.env.local` *(used for local testing, provisioning the first admin, and copying values into Vercel)*

---

## Step 2: Create Client's Supabase Account (PostgreSQL + Admin Auth)

Sign up / sign in at [supabase.com](https://supabase.com) using the **client's email**.

### 2A. Create Project
1. Click **New Project**.
2. Choose a project name (e.g., `clientgym-portal`), select the region closest to the gym (e.g., `Mumbai / ap-south-1` for India), and generate a strong **Database Password** (avoid `@`, `#`, `%`, `/` to prevent URL-encoding issues, or URL-encode them).
3. Wait ~2 minutes for provisioning to finish.

### 2B. Disable Public Signups (Mandatory Security Step)
1. Go to **Authentication → Sign In / Providers** (or **Authentication → Settings**).
2. Turn **OFF** **"Allow new users to sign up"** and click **Save**.
   *(Admin accounts must only be created via `admin:provision` or inside **Settings** by a `super_admin`.)*

### 2C. Get `DATABASE_URL` & `DIRECT_URL`
1. Click **Connect** at the top of the Supabase dashboard (or **Project Settings → Database**).
2. Under **Connection String → URI**:
   - **Transaction Pooler (port `6543`)**: Copy the URI, replace `[YOUR-PASSWORD]` with the database password, and append `?pgbouncer=true&connection_limit=5&pool_timeout=20`:
     ```text
     postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5&pool_timeout=20
     ```
     Paste into **`DATABASE_URL=`** in **both** `gym-portal-db/.env` and `gym-management-portal/.env.local`.
   - **Session Pooler / Direct Connection (port `5432`)**: Copy the URI and replace `[YOUR-PASSWORD]`:
     ```text
     postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres
     ```
     Paste into **`DIRECT_URL=`** in **both** `gym-portal-db/.env` and `gym-management-portal/.env.local`.

### 2D. Get Supabase Auth Keys
1. Go to **Project Settings (gear icon) → API** (or **API Keys**).
2. Copy and paste into **`gym-management-portal/.env.local`**:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL=`
   - **Publishable key (`sb_publishable_...`)** → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=`
   - **Secret key (`sb_secret_...`)** → `SUPABASE_SECRET_KEY=`

---

## Step 3: Create Client's Cloudflare Account (Private R2 Photo Storage)

Sign up / sign in at [dash.cloudflare.com](https://dash.cloudflare.com) using the **client's email**.

1. In the left sidebar, open **R2 Object Storage** (Cloudflare requires a payment method on file to activate R2; the free tier includes 10 GB/month).

### 3A. Create the Private Member Photo Bucket
1. Click **Create bucket**.
2. Name it `gym-private-members` (keep **Public Access / R2.dev** **DISABLED** — member photographs must remain strictly private).
3. Put `R2_PRIVATE_BUCKET="gym-private-members"` in `gym-management-portal/.env.local`.

### 3B. Add CORS Policy (Required for Direct Browser Uploads)
1. Inside `gym-private-members` → **Settings → CORS Policy → Add CORS Policy**, paste:
   ```json
   [
     {
       "AllowedOrigins": [
         "http://localhost:3001"
       ],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["Content-Type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   *(You will add the live Vercel domain here in Step 9.)*

### 3C. Generate R2 API Token
1. Go to **R2 Object Storage → Overview** and copy **Account ID** → paste into `R2_ACCOUNT_ID=` in `gym-management-portal/.env.local`.
2. Click **Manage R2 API Tokens → Create API Token**:
   - **Token Name:** `gym-portal-prod`
   - **Permissions:** **Object Read & Write**
   - **Apply to specific buckets only:** select `gym-private-members`
   - Click **Create API Token**.
3. Copy and paste into **`gym-management-portal/.env.local`**:
   - **Access Key ID** → `R2_ACCESS_KEY_ID=`
   - **Secret Access Key** → `R2_SECRET_ACCESS_KEY=` *(shown only once)*

---

## Step 4: Generate `CRON_SECRET`

Run in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste the output into **`CRON_SECRET=`** inside `gym-management-portal/.env.local`.

Save both `gym-portal-db/.env` and `gym-management-portal/.env.local`.

---

## Step 5: Initialize Database Tables & Sample Plans

Run inside `gym-portal-db/`:

```powershell
cd C:\Users\HP\Desktop\Github\gym-portal\gym-portal-db
npm install
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
```

- `db:migrate:deploy` creates all 4 tables (`admin_profiles`, `membership_plans`, `members`, `admin_activity_logs`) with default-deny Row Level Security enabled.
- `db:seed` adds 3 starter membership plans (you can edit or delete them later inside the portal).

---

## Step 6: Provision the Client's First Super Admin

Run inside `gym-management-portal/` (use the gym owner's name, email, and a strong password):

```powershell
cd C:\Users\HP\Desktop\Github\gym-portal\gym-management-portal
npm install
npm run admin:provision -- --email "owner@clientgym.com" --name "Gym Owner" --role super_admin --password "StrongPassword123!"
```

### Local Smoke Test (Optional)
```powershell
npm run dev
```
Open `http://localhost:3001/login`, sign in with the email and password above, and verify Overview, Plans, and Add Member work cleanly. Stop the server (`Ctrl+C`) before continuing.

---

## Step 7: Push to Client's GitHub Repository

Sign in to [github.com](https://github.com) with the **client's email** and create a **Private** repository (e.g., `gym-management-portal`).

Run from `C:\Users\HP\Desktop\Github\gym-portal`:

```powershell
cd C:\Users\HP\Desktop\Github\gym-portal
git init
git add .
git status
```

**Verify that `.env` and `.env.local` do NOT appear in `git status`.** Then commit and push:

```powershell
git commit -m "Initial gym management portal"
git branch -M main
git remote add origin https://github.com/<CLIENT_USERNAME>/<CLIENT_REPO>.git
git push -u origin main
```

---

## Step 8: Deploy on Client's Vercel Account

Sign up / sign in at [vercel.com](https://vercel.com) with the **client's email** (connect their GitHub account).

1. Click **Add New… → Project** and import the client's private GitHub repository.
2. **Project Name:** e.g. `clientgym-portal`.
3. **Root Directory:** click **Edit** → enter `gym-management-portal` → check **"Include source files outside of the Root Directory"**.
4. **Build and Output Settings → Install Command** (toggle Override **ON**):
   ```text
   npm --prefix ../gym-portal-db install --omit=dev && npm install
   ```
   *(Leave Build Command as `npm run build`.)*
5. **Environment Variables:** add every variable from `gym-management-portal/.env.local`:
   - `DATABASE_URL` *(with `?pgbouncer=true&connection_limit=5&pool_timeout=20`)*
   - `DIRECT_URL`
   - `BUSINESS_TIMEZONE` = `Asia/Kolkata`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
   - `R2_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_PRIVATE_BUCKET` = `gym-private-members`
   - `CRON_SECRET`
6. Click **Deploy**. Copy the live URL Vercel assigns (e.g., `https://clientgym-portal.vercel.app`), or attach the client's custom domain under **Settings → Domains**.

---

## Step 9: Post-Deployment Configuration & Verification

1. **Update Cloudflare R2 CORS Policy**:
   - Open Cloudflare → **R2 → `gym-private-members` → Settings → CORS Policy**.
   - Add the live production URL (and custom domain if used):
     ```json
     [
       {
         "AllowedOrigins": [
           "https://clientgym-portal.vercel.app",
           "https://portal.clientgym.com"
         ],
         "AllowedMethods": ["PUT", "GET", "HEAD"],
         "AllowedHeaders": ["Content-Type"],
         "MaxAgeSeconds": 3600
       }
     ]
     ```
2. **Verify Automated Daily Cron Jobs**:
   - In Vercel → **Project Settings → Cron Jobs**, confirm both daily jobs from `gym-management-portal/vercel.json` are active:
     - `/api/cron/lifecycle` (`5 18 * * *` UTC = `23:35 IST`) — moves expired members to `expired`, and members past the 30-day grace period to `inactive` (setting `inactive_since`).
     - `/api/cron/retention` (`20 18 * * *` UTC = `23:50 IST`) — permanently deletes members inactive for ≥ 6 months along with their R2 photographs.
3. **Production Smoke Test**:
   - Open `https://<LIVE_DOMAIN>/login` and sign in as the `super_admin`.
   - Go to **Settings** → verify **Cloudflare R2 Storage** and **Cron Secret** both show configured/green.
   - Go to **Active Members → Add Member**, create a test member with a compressed photo, verify the photo displays properly, and verify renewal/expiry date calculation.
   - *(Optional)* Create additional staff `admin` accounts from **Settings → Provision Administrator**.

---

## Ongoing Maintenance & Password Reset

- **Reset a Forgotten Admin Password**:
  ```powershell
  cd gym-management-portal
  npm run admin:provision -- --email "owner@clientgym.com" --password "NewStrongPassword123!" --reset-password
  ```
- **Database Backup / Restore**: See `gym-portal-db/docs/DATABASE.md`.

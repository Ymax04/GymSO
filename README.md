# GymSO — Multi-Tenant Gym Management SaaS

GymSO is a full-stack, white-label gym management platform built with **Next.js (App Router + TypeScript)**, **Tailwind CSS**, and **Supabase (PostgreSQL + Auth + Storage)** using 100% free-tier services.

## Core Capabilities

- **Multi-Tenant Isolation (RLS):** Shared PostgreSQL database where every gym-specific record includes `gym_id` and strict Row Level Security policies prevent cross-gym data access.
- **Role-Based Access Control:** `super_admin`, `gym_owner`, `trainer`, and `member`, validated in both Supabase RLS and Next.js Server Actions.
- **White-Label Branding:** Each gym has its own logo, brand colors (`primary_color`, `secondary_color`, `accent_color`), and dedicated portal URL (`/g/[slug]`).
- **Gym Owner & Trainer Dashboard (`/dashboard`):**
  - KPIs for active members, expired memberships, today's check-ins, and payment totals
  - Member CRUD, status toggling, expiry calculation, and unique member invitation links
  - Membership plan creation and duration management
  - Live attendance check-ins, duplicate prevention, automatic two-hour checkout, and visit history
  - Manual payment ledger (cash, card, bank transfer, UPI)
  - Structured weekly workout and diet plan builders, member assignments, and completion tracking
- **Member Portal (`/g/[slug]/portal`):**
  - Branded username/password login and invitation onboarding (`/g/[slug]/register?invite=...`); member accounts do not require email verification
  - Membership validity, assigned trainer, profile photo, visit streak, live check-in timer, assigned workout and diet plans, workout history, and personal payment history
- **Super Admin Console (`/admin`):**
  - Platform-wide gym overview, member/staff counts, subscription plan/status management, and gym enable/disable controls

---

## Free-Tier Setup Guide

### 1. Create a Supabase Project (Free Tier)
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the migration files in order:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_rls.sql`
   - `supabase/migrations/0003_storage.sql`
   - `supabase/migrations/0004_member_accounts_attendance_diets.sql`
3. Keep email confirmation enabled in Supabase Auth for gym-owner signups. The app provides a resend option and explains the two-emails-per-hour provider limit.
4. In **Authentication → URL Configuration**, add your Site URL (`http://localhost:3000` or your app URL) and Redirect URLs (`http://localhost:3000/auth/callback`, `https://your-app.example/auth/callback`).
   The fourth migration enables Supabase `pg_cron` and schedules server-side visit checkouts every minute; the migration requires the free `pg_cron` extension to be available.

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

```bash
cp .env.example .env.local
```

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only; required to create member credentials without email verification)
- `NEXT_PUBLIC_APP_URL`

Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code or commit its value.

### 3. Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Create the First Super Admin (Optional)
1. Create a user in **Supabase Dashboard → Authentication → Users** (e.g., `admin@gymso.app`).
2. Run this SQL in **Supabase SQL Editor** using that user's UUID:

```sql
INSERT INTO public.profiles (id, gym_id, role, full_name, email)
VALUES ('<AUTH_USER_UUID>', NULL, 'super_admin', 'GymSO Admin', 'admin@gymso.app')
ON CONFLICT (id) DO UPDATE
SET role = 'super_admin', gym_id = NULL;
```

### 5. Deploy to Vercel (Free Tier)
1. Push this repository to GitHub.
2. Import the repository into [vercel.com](https://vercel.com).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_APP_URL` in Vercel Environment Variables.
4. Deploy!

---

## Verification Scripts

```bash
npm run lint
npm test
npm run build
```

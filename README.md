<<<<<<< HEAD
# PayPing

**Stop chasing clients. Start getting paid.**

PayPing is a lightweight accounts receivable and payment follow-up management SaaS for freelancers, consultants, and small digital agencies (2–15 employees).

## Features
- **Supabase Authentication & Workspace Isolation**: Email/password signup, login, password reset, automatic workspace provisioning, and PostgreSQL Row Level Security across all tenant tables.
- **Onboarding**: Guided 4-step workspace setup (skippable) for business profile, default currency (`INR`, `USD`, `EUR`, `GBP`), timezone, and automated reminder preference.
- **Client Management**: Full CRUD, search, active/archived filtering, archive protection for clients with financial records, per-client reminder pause toggle, and payment/communication history.
- **Invoice & Payment Tracking**: Decimal-safe minor-unit money handling, multi-currency support, partial & full payment recording, duplicate transaction reference prevention, and consistent status derivation.
- **Automated Email Reminders**: Resend integration with customizable schedules, live email previews, manual reminders, idempotent cron processing (`/api/cron/reminders`), and Svix-verified Resend delivery webhooks (`/api/webhooks/resend`).
- **Promised Payment Tracking & Communication Timeline**: Log client commitments, auto-detect missed promise dates, and track emails, deliveries, bounces, payments, and internal notes chronologically.

## Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your credentials:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY`
   - `RESEND_FROM_EMAIL`
   - `RESEND_WEBHOOK_SECRET`
   - `CRON_SECRET`
   - `NEXT_PUBLIC_APP_URL`

3. **Apply Supabase database migrations**:
   Run the SQL files in `supabase/migrations/` in order in your Supabase SQL Editor (or via `npx supabase db push`):
   - `supabase/migrations/20261206000001_initial_schema.sql`
   - `supabase/migrations/20261206000002_rls_and_auth_triggers.sql`

4. **Configure Supabase Auth Redirect URLs**:
   In Supabase Authentication → URL Configuration, add:
   - `http://localhost:3000/auth/callback`
   - `https://your-production-domain.com/auth/callback`

5. **Configure Resend Webhook & Vercel Cron**:
   - Point Resend Webhooks to `https://your-production-domain.com/api/webhooks/resend` and set `RESEND_WEBHOOK_SECRET`.
   - `vercel.json` schedules `/api/cron/reminders` hourly; Vercel automatically passes `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is configured in Vercel project environment variables.

6. **Run development server & tests**:
   ```bash
   npm run dev
   npm run test:run
   npm run typecheck
   npm run build
   ```
=======
# Industry_Minor
university project 
>>>>>>> 4328787696a97ec60287f1858f30958ba9b88320

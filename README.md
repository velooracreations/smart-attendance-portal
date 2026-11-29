# Smart Attendance & Travel Management Portal

A full-stack Next.js (App Router), TypeScript, Tailwind CSS, and Supabase PostgreSQL portal for daily attendance tracking, IST working-hour calculations, leave & holiday management, client site visits, travel logs, travel expenses, and automated PDF/Excel monthly reports.

## Key Features

- **Authentication & RBAC**: Supabase Auth (Email/Password, Google OAuth, Email Verification, Password Reset) with PostgreSQL Row Level Security (RLS) isolating `USER` and `ADMIN` data.
- **IST (`Asia/Kolkata`) Precision**: Timestamps stored in UTC and evaluated in IST for check-in/check-out, split shifts, late arrivals, early departures, and half-day rules.
- **User Dashboard**: 12 live KPI cards, Today's Attendance check-in/check-out widget with live elapsed timer, Monthly Overview, Recharts daily hours chart, Recent Activities, and Quick Actions.
- **Monthly Calendar**: Color-coded calendar across all 9 statuses with date-detail drawer and inline editing.
- **Leave & Holiday Management**: Apply for leaves with supporting documents, manage personal/organization holidays, and enforce approval rules (pending leaves never count as approved).
- **Site Visits, Travel & Expenses**: GPS/Google Maps route previews with manual fallback, camera/file receipt uploads to private Supabase Storage, and category-wise expense charts.
- **Monthly Calculation Engine & Exports**: Transparent attendance percentage & physical presence percentage formulas, `jsPDF` formatted PDF exports, and `ExcelJS` 6-sheet Excel workbooks.
- **Admin Console**: Employee management, daily attendance administration, missing-record alerts, leave & expense approvals, organization & policy configuration, and immutable audit logs.

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Radix UI primitives, Lucide Icons, Recharts, React Hook Form + Zod
- **Backend & Database**: Next.js Server Actions & Route Handlers, Supabase Auth, Supabase PostgreSQL, Supabase Storage
- **Exports & Time**: `date-fns`, `date-fns-tz`, `jspdf`, `jspdf-autotable`, `exceljs`

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your Supabase keys:
   ```bash
   cp .env.example .env.local
   ```

3. **Run Supabase migrations**
   In your Supabase SQL Editor (or Supabase CLI), execute in order:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_rls_and_storage.sql`
   3. `supabase/seed.sql`

4. **Promote your first Admin user (server-side only)**
   Register normally through `/register`, then run in the Supabase SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'ADMIN'
   WHERE email = 'your-admin@company.com';
   ```

5. **Run development server & tests**
   ```bash
   npm test
   npm run dev
   ```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for GitHub and Vercel production deployment instructions.

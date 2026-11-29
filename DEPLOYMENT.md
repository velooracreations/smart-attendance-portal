# Production Deployment Guide (GitHub + Supabase + Vercel + Subdomain)

## 1. Custom Subdomain Setup (`velooracreations.in`)

Example subdomain: **`attendance.velooracreations.in`** (or `portal.velooracreations.in`).

### A. Vercel Custom Domain & DNS
1. Deploy the `smart-attendance-portal` project on Vercel.
2. Open **Vercel Project -> Settings -> Domains** and add **`attendance.velooracreations.in`**.
3. In your DNS registrar/provider for **`velooracreations.in`**, add the DNS record shown by Vercel (typically):
   - **Type**: `CNAME`
   - **Name / Host**: `attendance` (or `portal`)
   - **Value / Target**: `cname.vercel-dns.com`
   - *(If using Cloudflare DNS, keep Proxy Status as **DNS Only** during initial SSL certificate issuance, or use **Full (strict)** SSL/TLS mode.)*
4. Wait for Vercel to verify DNS propagation and issue the TLS certificate.

## 2. Supabase Configuration

1. Create a Supabase project in the **ap-south-1 (Mumbai)** region for lowest latency in India.
2. Run in order via the Supabase SQL Editor:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_storage.sql`
   - `supabase/seed.sql`
3. In **Authentication -> URL Configuration**:
   - **Site URL**: `https://attendance.velooracreations.in`
   - **Redirect URLs**:
     - `http://localhost:3000/auth/callback`
     - `https://attendance.velooracreations.in/auth/callback`
4. In **Authentication -> Providers -> Google**:
   - Enable Google OAuth and configure your Google Cloud OAuth Client ID and Client Secret:
     - **Authorized JavaScript origins**: `https://attendance.velooracreations.in`, `http://localhost:3000`
     - **Authorized redirect URI**: `https://<your-project-ref>.supabase.co/auth/v1/callback`

## 3. Google Maps API Restriction (Optional)

If `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is configured:
- Restrict HTTP referrers in Google Cloud Console to:
  - `https://attendance.velooracreations.in/*`
  - `http://localhost:3000/*`

## 4. GitHub Repository

```bash
git config user.name "Your Name"
git config user.email "you@velooracreations.in"
git add .
git commit -m "Initial production release: Smart Attendance & Travel Management Portal"
git branch -M main
git remote add origin https://github.com/<your-org>/<your-repo>.git
git push -u origin main
```

## 5. Vercel Environment Variables

Set the following in **Vercel -> Project Settings -> Environment Variables**:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` *(Server-only, never `NEXT_PUBLIC_`)*
- `NEXT_PUBLIC_APP_URL=https://attendance.velooracreations.in`
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` *(Optional)*
- `RESEND_API_KEY` / `RESEND_FROM_EMAIL=noreply@velooracreations.in` / `ENABLE_EMAIL_NOTIFICATIONS` *(Optional)*

Deploy and verify `https://attendance.velooracreations.in/api/health` returns `200 OK` with `supabaseConfigured: true`.

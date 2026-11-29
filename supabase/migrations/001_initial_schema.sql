-- ============================================================================
-- Smart Attendance & Travel Management Portal - Initial Schema
-- Timezone standard: UTC storage, Asia/Kolkata (IST) business presentation
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function for updated_at timestamps
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  employee_id TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  department TEXT,
  designation TEXT,
  phone TEXT,
  avatar_url TEXT,
  notification_preferences JSONB NOT NULL DEFAULT '{"in_app": true, "email": false}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_active ON public.profiles(is_active);
CREATE INDEX IF NOT EXISTS idx_profiles_employee_id ON public.profiles(employee_id);

-- ----------------------------------------------------------------------------
-- 2. ORGANIZATION SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organization_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_name TEXT NOT NULL DEFAULT 'Smart Attendance & Travel Portal',
  organization_logo_url TEXT,
  default_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  weekly_off_days INTEGER[] NOT NULL DEFAULT '{0}', -- 0 = Sunday, 6 = Saturday
  email_notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  allow_user_personal_holidays BOOLEAN NOT NULL DEFAULT TRUE,
  allow_user_attendance_edit BOOLEAN NOT NULL DEFAULT TRUE,
  site_visit_counts_as TEXT NOT NULL DEFAULT 'SITE_VISIT' CHECK (site_visit_counts_as IN ('PRESENT', 'SITE_VISIT')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 3. ATTENDANCE POLICIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'Default Organization Policy',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  office_start_time TIME NOT NULL DEFAULT '09:30:00',
  office_close_time TIME NOT NULL DEFAULT '18:30:00',
  required_daily_hours NUMERIC(4,2) NOT NULL DEFAULT 8.00,
  grace_period_minutes INTEGER NOT NULL DEFAULT 15 CHECK (grace_period_minutes >= 0),
  min_full_day_hours NUMERIC(4,2) NOT NULL DEFAULT 8.00,
  min_half_day_hours NUMERIC(4,2) NOT NULL DEFAULT 4.00,
  early_departure_threshold_minutes INTEGER NOT NULL DEFAULT 15 CHECK (early_departure_threshold_minutes >= 0),
  overtime_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  present_unit NUMERIC(3,2) NOT NULL DEFAULT 1.00,
  half_day_unit NUMERIC(3,2) NOT NULL DEFAULT 0.50,
  paid_leave_unit NUMERIC(3,2) NOT NULL DEFAULT 1.00,
  unpaid_leave_unit NUMERIC(3,2) NOT NULL DEFAULT 1.00,
  wfh_counts_as_present BOOLEAN NOT NULL DEFAULT TRUE,
  site_visit_counts_as_present BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 4. ATTENDANCE RECORDS (Daily Master Record)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'PRESENT' CHECK (
    status IN (
      'PRESENT',
      'ABSENT',
      'HALF_DAY',
      'PAID_LEAVE',
      'UNPAID_LEAVE',
      'HOLIDAY',
      'WEEKLY_OFF',
      'SITE_VISIT',
      'WORK_FROM_HOME'
    )
  ),
  check_in_at TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  total_working_minutes INTEGER NOT NULL DEFAULT 0 CHECK (total_working_minutes >= 0),
  break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
  late_arrival_minutes INTEGER NOT NULL DEFAULT 0 CHECK (late_arrival_minutes >= 0),
  early_departure_minutes INTEGER NOT NULL DEFAULT 0 CHECK (early_departure_minutes >= 0),
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  is_early_departure BOOLEAN NOT NULL DEFAULT FALSE,
  entry_type TEXT NOT NULL DEFAULT 'AUTOMATIC' CHECK (entry_type IN ('AUTOMATIC', 'MANUAL')),
  location_text TEXT,
  remarks TEXT,
  correction_reason TEXT,
  correction_status TEXT NOT NULL DEFAULT 'NONE' CHECK (
    correction_status IN ('NONE', 'PENDING', 'APPROVED', 'REJECTED')
  ),
  corrected_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_attendance_user_date UNIQUE (user_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_user_date ON public.attendance_records(user_id, attendance_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance_records(attendance_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON public.attendance_records(status);

-- ----------------------------------------------------------------------------
-- 5. ATTENDANCE SESSIONS (Multiple check-in / check-out split shifts per day)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_record_id UUID NOT NULL REFERENCES public.attendance_records(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  check_in_at TIMESTAMPTZ NOT NULL,
  check_out_at TIMESTAMPTZ,
  duration_minutes INTEGER NOT NULL DEFAULT 0 CHECK (duration_minutes >= 0),
  location_text TEXT,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_sessions_record ON public.attendance_sessions(attendance_record_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON public.attendance_sessions(user_id, session_date DESC);

-- ----------------------------------------------------------------------------
-- 6. LEAVE APPLICATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leave_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK (
    leave_type IN ('CASUAL', 'SICK', 'PAID', 'UNPAID', 'EMERGENCY', 'HALF_DAY')
  ),
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  duration_type TEXT NOT NULL DEFAULT 'FULL_DAY' CHECK (duration_type IN ('FULL_DAY', 'HALF_DAY')),
  total_days NUMERIC(4,1) NOT NULL DEFAULT 1.0 CHECK (total_days > 0),
  reason TEXT NOT NULL,
  attachment_path TEXT,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_leave_dates CHECK (to_date >= from_date)
);

CREATE INDEX IF NOT EXISTS idx_leaves_user_status ON public.leave_applications(user_id, status);
CREATE INDEX IF NOT EXISTS idx_leaves_dates ON public.leave_applications(from_date, to_date);

-- ----------------------------------------------------------------------------
-- 7. HOLIDAY RECORDS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.holiday_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_name TEXT NOT NULL,
  holiday_date DATE NOT NULL,
  holiday_type TEXT NOT NULL CHECK (
    holiday_type IN ('NATIONAL', 'PUBLIC', 'FESTIVAL', 'COMPANY', 'PERSONAL')
  ),
  description TEXT,
  is_org_wide BOOLEAN NOT NULL DEFAULT TRUE,
  applicable_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_holidays_date ON public.holiday_records(holiday_date);
CREATE INDEX IF NOT EXISTS idx_holidays_user ON public.holiday_records(applicable_user_id);

-- ----------------------------------------------------------------------------
-- 8. SITE VISITS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attendance_record_id UUID REFERENCES public.attendance_records(id) ON DELETE SET NULL,
  visit_date DATE NOT NULL,
  client_name TEXT NOT NULL,
  company_name TEXT NOT NULL,
  site_location TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  contact_person TEXT,
  contact_number TEXT,
  visit_purpose TEXT NOT NULL,
  check_in_at TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  visit_duration_minutes INTEGER NOT NULL DEFAULT 0 CHECK (visit_duration_minutes >= 0),
  visit_status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (
    visit_status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')
  ),
  remarks TEXT,
  attachment_paths TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_site_visits_user_date ON public.site_visits(user_id, visit_date DESC);

-- ----------------------------------------------------------------------------
-- 9. TRAVEL RECORDS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.travel_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  site_visit_id UUID REFERENCES public.site_visits(id) ON DELETE SET NULL,
  travel_date DATE NOT NULL,
  starting_location TEXT NOT NULL,
  starting_lat DOUBLE PRECISION,
  starting_lng DOUBLE PRECISION,
  destination TEXT NOT NULL,
  destination_lat DOUBLE PRECISION,
  destination_lng DOUBLE PRECISION,
  travel_purpose TEXT NOT NULL,
  travel_mode TEXT NOT NULL CHECK (
    travel_mode IN ('TWO_WHEELER', 'FOUR_WHEELER', 'PUBLIC_TRANSPORT', 'TRAIN', 'BUS', 'FLIGHT', 'OTHER')
  ),
  departure_time TIME,
  arrival_time TIME,
  distance_km NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (distance_km >= 0),
  distance_source TEXT NOT NULL DEFAULT 'MANUAL' CHECK (distance_source IN ('MANUAL', 'GOOGLE_MAPS')),
  client_company_name TEXT,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_travel_user_date ON public.travel_records(user_id, travel_date DESC);
CREATE INDEX IF NOT EXISTS idx_travel_mode ON public.travel_records(travel_mode);

-- ----------------------------------------------------------------------------
-- 10. EXPENSE RECORDS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  travel_record_id UUID REFERENCES public.travel_records(id) ON DELETE SET NULL,
  expense_date DATE NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('FUEL', 'FOOD', 'ACCOMMODATION', 'TRANSPORTATION', 'PARKING', 'TOLL', 'OTHER')
  ),
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  description TEXT NOT NULL,
  receipt_path TEXT,
  payment_method TEXT NOT NULL DEFAULT 'UPI' CHECK (
    payment_method IN ('CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CORPORATE_CARD', 'OTHER')
  ),
  approval_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    approval_status IN ('PENDING', 'APPROVED', 'REJECTED')
  ),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON public.expense_records(user_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_status ON public.expense_records(approval_status);

-- ----------------------------------------------------------------------------
-- 11. NOTIFICATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'SYSTEM',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  action_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 12. AUDIT LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  old_data JSONB,
  new_data JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_audit_actor ON public.audit_logs(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON public.audit_logs(entity_type, created_at DESC);

-- ----------------------------------------------------------------------------
-- UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles',
    'organization_settings',
    'attendance_policies',
    'attendance_records',
    'attendance_sessions',
    'leave_applications',
    'holiday_records',
    'site_visits',
    'travel_records',
    'expense_records',
    'notifications'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at_%I ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER set_updated_at_%I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- PROFILE CREATION TRIGGER (Always enforces role = 'USER' on self-signup)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  generated_emp_id TEXT;
BEGIN
  generated_emp_id := 'EMP-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 6));

  INSERT INTO public.profiles (id, email, full_name, employee_id, role, is_active, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1)),
    generated_emp_id,
    'USER',
    TRUE,
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Notify all active admins about new user registration
  INSERT INTO public.notifications (user_id, title, message, category, action_url)
  SELECT p.id,
         'New Employee Registered',
         COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email) || ' joined the portal.',
         'ADMIN',
         '/admin/employees'
  FROM public.profiles p
  WHERE p.role = 'ADMIN' AND p.is_active = TRUE;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- PREVENT SELF-PRIVILEGE ESCALATION TRIGGER (Must be SECURITY INVOKER so current_user is accurate)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_role_and_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
BEGIN
  -- Allow service_role / postgres migrations
  IF current_user IN ('postgres', 'service_role') OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO caller_role FROM public.profiles WHERE id = auth.uid();

  IF caller_role IS DISTINCT FROM 'ADMIN' THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Unauthorized: only administrators can modify user roles.';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Unauthorized: only administrators can activate or deactivate accounts.';
    END IF;
    IF NEW.employee_id IS DISTINCT FROM OLD.employee_id THEN
      RAISE EXCEPTION 'Unauthorized: only administrators can modify employee IDs.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_role ON public.profiles;
CREATE TRIGGER trg_protect_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role_and_status();

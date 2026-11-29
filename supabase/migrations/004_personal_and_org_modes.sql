-- ============================================================================
-- Migration 004: Dual Mode Support (PERSONAL vs ORGANIZATION)
-- - PERSONAL: Open self-registration, self-managed attendance, leaves, expenses & schedule
-- - ORGANIZATION: Admin-registered employees, strict approval & correction workflows
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type TEXT NOT NULL DEFAULT 'PERSONAL'
  CHECK (account_type IN ('PERSONAL', 'ORGANIZATION'));

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS personal_policy JSONB;

CREATE INDEX IF NOT EXISTS idx_profiles_account_type ON public.profiles(account_type);

-- Helper function to check if caller is an active PERSONAL account
CREATE OR REPLACE FUNCTION public.is_personal_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND account_type = 'PERSONAL'
      AND is_active = TRUE
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_personal_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_personal_user() TO authenticated;

-- Update handle_new_user so self-signups always start as PERSONAL USER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  generated_emp_id TEXT;
BEGIN
  generated_emp_id := 'USR-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 6));

  INSERT INTO public.profiles (
    id, email, full_name, employee_id, role, account_type, is_active, avatar_url
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1)),
    generated_emp_id,
    'USER',
    'PERSONAL',
    TRUE,
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Protect role, is_active, employee_id, AND account_type from non-admin edits
CREATE OR REPLACE FUNCTION public.protect_profile_role_and_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
BEGIN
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
    IF NEW.account_type IS DISTINCT FROM OLD.account_type THEN
      RAISE EXCEPTION 'Unauthorized: only administrators can change account type.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Update attendance field protection trigger:
-- PERSONAL users manage their own records freely; ORGANIZATION employees follow strict rules.
CREATE OR REPLACE FUNCTION public.protect_attendance_record_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role') OR auth.uid() IS NULL OR public.is_admin() OR public.is_personal_user() THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('PRESENT', 'HALF_DAY', 'WORK_FROM_HOME', 'SITE_VISIT') THEN
    RAISE EXCEPTION 'Unauthorized: organization employees cannot set attendance status to %.', NEW.status;
  END IF;

  IF NEW.correction_status IS DISTINCT FROM OLD.correction_status
     AND NEW.correction_status NOT IN ('NONE', 'PENDING') THEN
    RAISE EXCEPTION 'Unauthorized: only administrators can approve or reject corrections.';
  END IF;

  IF NEW.corrected_by IS DISTINCT FROM OLD.corrected_by AND NEW.corrected_by IS NOT NULL THEN
    RAISE EXCEPTION 'Unauthorized: only administrators can set corrected_by.';
  END IF;

  RETURN NEW;
END;
$$;

-- Allow PERSONAL users to self-manage attendance_records, leave_applications, and expense_records
-- while keeping strict approval enforcement for ORGANIZATION employees.
ALTER POLICY "Users insert own attendance; admins insert all"
  ON public.attendance_records
  WITH CHECK (
    public.is_admin()
    OR (auth.uid() = user_id AND public.is_personal_user() AND corrected_by IS NULL)
    OR (
      auth.uid() = user_id
      AND public.is_active_user()
      AND status IN ('PRESENT', 'HALF_DAY', 'WORK_FROM_HOME', 'SITE_VISIT')
      AND correction_status IN ('NONE', 'PENDING')
      AND corrected_by IS NULL
    )
  );

ALTER POLICY "Only admins delete attendance records"
  ON public.attendance_records
  USING (public.is_admin() OR (auth.uid() = user_id AND public.is_personal_user()));

ALTER POLICY "Users submit own leaves"
  ON public.leave_applications
  WITH CHECK (
    (auth.uid() = user_id AND public.is_personal_user() AND status IN ('PENDING', 'APPROVED'))
    OR (auth.uid() = user_id AND public.is_active_user() AND status = 'PENDING')
  );

ALTER POLICY "Users delete own pending leaves; admins delete all"
  ON public.leave_applications
  USING (
    public.is_admin()
    OR (auth.uid() = user_id AND public.is_personal_user())
    OR (auth.uid() = user_id AND status = 'PENDING' AND public.is_active_user())
  );

ALTER POLICY "Users submit own pending expenses"
  ON public.expense_records
  WITH CHECK (
    (auth.uid() = user_id AND public.is_personal_user() AND approval_status IN ('PENDING', 'APPROVED'))
    OR (auth.uid() = user_id AND public.is_active_user() AND approval_status = 'PENDING')
  );

ALTER POLICY "Users delete own pending expenses; admins delete all"
  ON public.expense_records
  USING (
    public.is_admin()
    OR (auth.uid() = user_id AND public.is_personal_user())
    OR (auth.uid() = user_id AND approval_status = 'PENDING' AND public.is_active_user())
  );

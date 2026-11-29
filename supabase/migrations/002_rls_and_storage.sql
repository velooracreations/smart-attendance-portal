-- ============================================================================
-- Smart Attendance & Travel Management Portal - RLS & Storage Security
-- ============================================================================

-- Helper functions to verify active user and admin role cleanly in RLS
CREATE OR REPLACE FUNCTION public.is_admin()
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
      AND role = 'ADMIN'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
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
      AND is_active = TRUE
  );
$$;

-- Enable RLS on all 12 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holiday_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES
CREATE POLICY "Users view own profile; admins view all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users update own profile; admins update all"
  ON public.profiles FOR UPDATE
  USING ((auth.uid() = id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = id AND public.is_active_user()) OR public.is_admin());

-- 2. ORGANIZATION SETTINGS
CREATE POLICY "Authenticated active users read org settings"
  ON public.organization_settings FOR SELECT
  USING (public.is_active_user() OR public.is_admin());

CREATE POLICY "Only admins manage org settings"
  ON public.organization_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. ATTENDANCE POLICIES
CREATE POLICY "Authenticated active users read attendance policies"
  ON public.attendance_policies FOR SELECT
  USING (public.is_active_user() OR public.is_admin());

CREATE POLICY "Only admins manage attendance policies"
  ON public.attendance_policies FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. ATTENDANCE RECORDS (Strict: regular users cannot self-grant leave/holiday or self-approve corrections)
CREATE POLICY "Users read own attendance; admins read all"
  ON public.attendance_records FOR SELECT
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users insert own attendance; admins insert all"
  ON public.attendance_records FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (
      auth.uid() = user_id
      AND public.is_active_user()
      AND status IN ('PRESENT', 'HALF_DAY', 'WORK_FROM_HOME', 'SITE_VISIT')
      AND correction_status IN ('NONE', 'PENDING')
      AND corrected_by IS NULL
    )
  );

CREATE POLICY "Users update own attendance; admins update all"
  ON public.attendance_records FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

-- Enforce field-level protection on non-admin attendance updates so employees
-- can still request corrections on admin-touched rows without altering protected fields.
-- Must be SECURITY INVOKER so current_user reflects the calling role rather than postgres.
CREATE OR REPLACE FUNCTION public.protect_attendance_record_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role') OR auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('PRESENT', 'HALF_DAY', 'WORK_FROM_HOME', 'SITE_VISIT') THEN
    RAISE EXCEPTION 'Unauthorized: employees cannot set attendance status to %.', NEW.status;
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

DROP TRIGGER IF EXISTS trg_protect_attendance_fields ON public.attendance_records;
CREATE TRIGGER trg_protect_attendance_fields
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.protect_attendance_record_fields();

CREATE POLICY "Only admins delete attendance records"
  ON public.attendance_records FOR DELETE
  USING (public.is_admin());

-- 5. ATTENDANCE SESSIONS
CREATE POLICY "Users read own sessions; admins read all"
  ON public.attendance_sessions FOR SELECT
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users insert own sessions; admins insert all"
  ON public.attendance_sessions FOR INSERT
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users update own sessions; admins update all"
  ON public.attendance_sessions FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Only admins delete sessions"
  ON public.attendance_sessions FOR DELETE
  USING (public.is_admin());

-- 6. LEAVE APPLICATIONS
CREATE POLICY "Users read own leaves; admins read all"
  ON public.leave_applications FOR SELECT
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users submit own leaves"
  ON public.leave_applications FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.is_active_user() AND status = 'PENDING');

CREATE POLICY "Users cancel own pending leaves; admins review all"
  ON public.leave_applications FOR UPDATE
  USING ((auth.uid() = user_id AND status = 'PENDING' AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = user_id AND status = 'PENDING' AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users delete own pending leaves; admins delete all"
  ON public.leave_applications FOR DELETE
  USING ((auth.uid() = user_id AND status = 'PENDING' AND public.is_active_user()) OR public.is_admin());

-- 7. HOLIDAY RECORDS
CREATE POLICY "Users read org holidays and own personal holidays"
  ON public.holiday_records FOR SELECT
  USING (
    public.is_admin()
    OR (public.is_active_user() AND (is_org_wide = TRUE OR applicable_user_id = auth.uid()))
  );

CREATE POLICY "Users insert personal holidays; admins insert any"
  ON public.holiday_records FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (
      public.is_active_user()
      AND is_org_wide = FALSE
      AND holiday_type = 'PERSONAL'
      AND applicable_user_id = auth.uid()
      AND created_by = auth.uid()
    )
  );

CREATE POLICY "Users update own personal holidays; admins update any"
  ON public.holiday_records FOR UPDATE
  USING (public.is_admin() OR (public.is_active_user() AND is_org_wide = FALSE AND applicable_user_id = auth.uid()))
  WITH CHECK (public.is_admin() OR (public.is_active_user() AND is_org_wide = FALSE AND applicable_user_id = auth.uid()));

CREATE POLICY "Users delete own personal holidays; admins delete any"
  ON public.holiday_records FOR DELETE
  USING (public.is_admin() OR (public.is_active_user() AND is_org_wide = FALSE AND applicable_user_id = auth.uid()));

-- 8. SITE VISITS
CREATE POLICY "Users read own site visits; admins read all"
  ON public.site_visits FOR SELECT
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users insert own site visits"
  ON public.site_visits FOR INSERT
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users update own site visits; admins update all"
  ON public.site_visits FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users delete own site visits; admins delete all"
  ON public.site_visits FOR DELETE
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

-- 9. TRAVEL RECORDS
CREATE POLICY "Users read own travel; admins read all"
  ON public.travel_records FOR SELECT
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users insert own travel"
  ON public.travel_records FOR INSERT
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users update own travel; admins update all"
  ON public.travel_records FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users delete own travel; admins delete all"
  ON public.travel_records FOR DELETE
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

-- 10. EXPENSE RECORDS
CREATE POLICY "Users read own expenses; admins read all"
  ON public.expense_records FOR SELECT
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users submit own pending expenses"
  ON public.expense_records FOR INSERT
  WITH CHECK (auth.uid() = user_id AND public.is_active_user() AND approval_status = 'PENDING');

CREATE POLICY "Users update own pending expenses; admins review all"
  ON public.expense_records FOR UPDATE
  USING ((auth.uid() = user_id AND approval_status = 'PENDING' AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = user_id AND approval_status = 'PENDING' AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Users delete own pending expenses; admins delete all"
  ON public.expense_records FOR DELETE
  USING ((auth.uid() = user_id AND approval_status = 'PENDING' AND public.is_active_user()) OR public.is_admin());

-- 11. NOTIFICATIONS (Active user read/mark-read; admin/server insert)
CREATE POLICY "Active users read own notifications; admins read all"
  ON public.notifications FOR SELECT
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Active users update own notifications; admins update all"
  ON public.notifications FOR UPDATE
  USING ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin())
  WITH CHECK ((auth.uid() = user_id AND public.is_active_user()) OR public.is_admin());

CREATE POLICY "Only admins or service role insert notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (public.is_admin());

-- 12. AUDIT LOGS (Server/Admin only insert & read)
CREATE POLICY "Only admins view audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Only admins or service role insert audit logs"
  ON public.audit_logs FOR INSERT
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- SUPABASE STORAGE BUCKETS & POLICIES
-- Private bucket for documents (receipts, site photos, leave docs)
-- Public-read bucket for organization logos
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('portal-documents', 'portal-documents', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('org-assets', 'org-assets', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'])
ON CONFLICT (id) DO NOTHING;

-- Folder convention in portal-documents: {user_id}/{module}/{filename}
CREATE POLICY "Active users upload own portal documents"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'portal-documents'
    AND public.is_active_user()
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Active users view own portal documents; admins view all"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'portal-documents'
    AND (
      ((storage.foldername(name))[1] = auth.uid()::text AND public.is_active_user())
      OR public.is_admin()
    )
  );

CREATE POLICY "Active users delete own portal documents; admins delete all"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'portal-documents'
    AND (
      ((storage.foldername(name))[1] = auth.uid()::text AND public.is_active_user())
      OR public.is_admin()
    )
  );

CREATE POLICY "Org assets public read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'org-assets');

CREATE POLICY "Only admins manage org assets"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'org-assets' AND public.is_admin());

CREATE POLICY "Only admins update org assets"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'org-assets' AND public.is_admin());

CREATE POLICY "Only admins delete org assets"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'org-assets' AND public.is_admin());

-- ============================================================================
-- Seed default organization settings and attendance policy
-- ============================================================================

INSERT INTO public.organization_settings (
  organization_name,
  default_timezone,
  weekly_off_days,
  email_notifications_enabled,
  allow_user_personal_holidays,
  allow_user_attendance_edit,
  site_visit_counts_as
)
SELECT
  'Smart Attendance & Travel Portal',
  'Asia/Kolkata',
  '{0}',
  FALSE,
  TRUE,
  TRUE,
  'SITE_VISIT'
WHERE NOT EXISTS (SELECT 1 FROM public.organization_settings);

INSERT INTO public.attendance_policies (
  name,
  is_active,
  office_start_time,
  office_close_time,
  required_daily_hours,
  grace_period_minutes,
  min_full_day_hours,
  min_half_day_hours,
  early_departure_threshold_minutes,
  overtime_enabled,
  present_unit,
  half_day_unit,
  paid_leave_unit,
  unpaid_leave_unit,
  wfh_counts_as_present,
  site_visit_counts_as_present
)
SELECT
  'Standard IST Policy',
  TRUE,
  '09:30:00',
  '18:30:00',
  8.00,
  15,
  8.00,
  4.00,
  15,
  TRUE,
  1.00,
  0.50,
  1.00,
  1.00,
  TRUE,
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.attendance_policies);

-- Sample Indian National Holidays (editable by Admin)
INSERT INTO public.holiday_records (holiday_name, holiday_date, holiday_type, description, is_org_wide)
VALUES
  ('Republic Day', '2026-01-26', 'NATIONAL', 'National Holiday of India', TRUE),
  ('Independence Day', '2026-08-15', 'NATIONAL', 'National Holiday of India', TRUE),
  ('Gandhi Jayanti', '2026-10-02', 'NATIONAL', 'National Holiday of India', TRUE),
  ('Christmas Day', '2026-12-25', 'PUBLIC', 'Public Holiday', TRUE)
ON CONFLICT DO NOTHING;

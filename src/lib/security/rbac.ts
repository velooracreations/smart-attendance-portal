import { redirect } from "next/navigation";
import { createClient, isServerSupabaseConfigured } from "@/lib/supabase/server";
import type {
  AttendancePolicy,
  OrganizationSettings,
  Profile,
} from "@/types/portal";

export const DEFAULT_POLICY_FALLBACK: AttendancePolicy = {
  id: "default-policy",
  name: "Standard IST Policy",
  is_active: true,
  office_start_time: "09:30:00",
  office_close_time: "18:30:00",
  required_daily_hours: 8,
  grace_period_minutes: 15,
  min_full_day_hours: 8,
  min_half_day_hours: 4,
  early_departure_threshold_minutes: 15,
  overtime_enabled: true,
  present_unit: 1,
  half_day_unit: 0.5,
  paid_leave_unit: 1,
  unpaid_leave_unit: 1,
  wfh_counts_as_present: true,
  site_visit_counts_as_present: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const DEFAULT_ORG_SETTINGS_FALLBACK: OrganizationSettings = {
  id: "default-org",
  organization_name: "Smart Attendance & Travel Portal",
  organization_logo_url: null,
  default_timezone: "Asia/Kolkata",
  weekly_off_days: [0],
  email_notifications_enabled: false,
  allow_user_personal_holidays: true,
  allow_user_attendance_edit: true,
  site_visit_counts_as: "SITE_VISIT",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export async function getAuthenticatedContext(): Promise<{
  userId: string;
  profile: Profile;
}> {
  if (!isServerSupabaseConfigured()) {
    redirect("/login?setup=required");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    redirect("/login?error=profile_missing");
  }

  if (!profile.is_active) {
    redirect("/login?error=account_deactivated");
  }

  return {
    userId: user.id,
    profile: profile as Profile,
  };
}

export async function requireAdminContext() {
  const ctx = await getAuthenticatedContext();
  if (ctx.profile.role !== "ADMIN") {
    redirect("/dashboard?error=unauthorized_admin");
  }
  return ctx;
}

/**
 * Non-redirecting API guard for Route Handlers and Server Actions.
 */
export async function getApiAuthContext(): Promise<
  | { ok: true; userId: string; profile: Profile }
  | { ok: false; status: number; error: string }
> {
  if (!isServerSupabaseConfigured()) {
    return { ok: false, status: 503, error: "Supabase is not configured" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, status: 401, error: "Authentication required" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return { ok: false, status: 403, error: "Profile not found" };
  }

  if (!profile.is_active) {
    return { ok: false, status: 403, error: "Account is deactivated" };
  }

  return { ok: true, userId: user.id, profile: profile as Profile };
}

export async function getActivePolicyAndOrgSettings(): Promise<{
  policy: AttendancePolicy;
  orgSettings: OrganizationSettings;
}> {
  const supabase = await createClient();

  const [{ data: policyRow }, { data: orgRow }] = await Promise.all([
    supabase
      .from("attendance_policies")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("organization_settings")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    policy: (policyRow as AttendancePolicy) ?? DEFAULT_POLICY_FALLBACK,
    orgSettings: (orgRow as OrganizationSettings) ?? DEFAULT_ORG_SETTINGS_FALLBACK,
  };
}

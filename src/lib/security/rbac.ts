import { cache } from "react";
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

export const getAuthenticatedContext = cache(async (): Promise<{
  userId: string;
  profile: Profile;
}> => {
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
});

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

let cachedBaselineSettings: {
  timestamp: number;
  policy: AttendancePolicy;
  orgSettings: OrganizationSettings;
} | null = null;

export function invalidateBaselineSettingsCache() {
  cachedBaselineSettings = null;
}

async function fetchBaselineSettings() {
  const now = Date.now();
  if (cachedBaselineSettings && now - cachedBaselineSettings.timestamp < 60_000) {
    return {
      policy: cachedBaselineSettings.policy,
      orgSettings: cachedBaselineSettings.orgSettings,
    };
  }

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

  const policy = (policyRow as AttendancePolicy) ?? DEFAULT_POLICY_FALLBACK;
  const orgSettings = (orgRow as OrganizationSettings) ?? DEFAULT_ORG_SETTINGS_FALLBACK;

  cachedBaselineSettings = {
    timestamp: now,
    policy,
    orgSettings,
  };

  return { policy, orgSettings };
}

export const getActivePolicyAndOrgSettings = cache(async (
  profile?: Profile | null
): Promise<{
  policy: AttendancePolicy;
  orgSettings: OrganizationSettings;
}> => {
  const { policy: basePolicy, orgSettings: baseOrg } = await fetchBaselineSettings();

  let policy: AttendancePolicy = { ...basePolicy };
  let orgSettings: OrganizationSettings = { ...baseOrg };

  // In PERSONAL mode, apply the user's own work schedule and weekly off preferences if configured
  if (profile?.account_type === "PERSONAL" && profile.personal_policy) {
    const pp = profile.personal_policy;
    policy = {
      ...policy,
      office_start_time: pp.office_start_time || policy.office_start_time,
      office_close_time: pp.office_close_time || policy.office_close_time,
      required_daily_hours:
        typeof pp.required_daily_hours === "number"
          ? pp.required_daily_hours
          : policy.required_daily_hours,
      grace_period_minutes:
        typeof pp.grace_period_minutes === "number"
          ? pp.grace_period_minutes
          : policy.grace_period_minutes,
    };
    if (Array.isArray(pp.weekly_off_days)) {
      orgSettings = {
        ...orgSettings,
        weekly_off_days: pp.weekly_off_days,
        allow_user_attendance_edit: true,
        allow_user_personal_holidays: true,
      };
    }
  }

  return { policy, orgSettings };
});

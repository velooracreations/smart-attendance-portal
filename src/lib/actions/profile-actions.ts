"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getApiAuthContext } from "@/lib/security/rbac";
import { logAuditEvent } from "@/lib/security/audit";
import { profileUpdateSchema } from "@/lib/validations/schemas";

export async function updateProfileAction(rawInput: unknown) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const parsed = profileUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid profile data",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      department: parsed.data.department || null,
      designation: parsed.data.designation || null,
      phone: parsed.data.phone || null,
    })
    .eq("id", auth.userId);

  if (error) return { ok: false as const, error: error.message };

  await logAuditEvent({
    actorId: auth.userId,
    action: "UPDATE_PROFILE",
    entityType: "profiles",
    entityId: auth.userId,
    newData: parsed.data as unknown as Record<string, unknown>,
  });

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { ok: true as const };
}

export async function updateUserPreferencesAction(prefs: {
  in_app: boolean;
  email: boolean;
}) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      notification_preferences: {
        in_app: Boolean(prefs.in_app),
        email: Boolean(prefs.email),
      },
    })
    .eq("id", auth.userId);

  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/settings");
  return { ok: true as const };
}

export async function updatePersonalScheduleAction(input: {
  officeStartTime: string;
  officeCloseTime: string;
  requiredDailyHours: number;
  gracePeriodMinutes: number;
  weeklyOffDays: number[];
  /** "CALENDAR" (default 1st–last) or "CUSTOM" (cycleStartDay to cycleStartDay-1). */
  cycleType?: "CALENDAR" | "CUSTOM";
  /** Day of month 1-28 where the custom cycle begins. Used only when cycleType="CUSTOM". */
  cycleStartDay?: number;
}) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  if (auth.profile.account_type !== "PERSONAL") {
    return {
      ok: false as const,
      error: "Organization accounts use company-configured schedules.",
    };
  }

  const normalize = (t: string) => (t.length === 5 ? `${t}:00` : t);
  const rawCycleStart = Number(input.cycleStartDay ?? 1);
  const cycleStartDay = Math.min(28, Math.max(1, rawCycleStart));

  const existingPolicy =
    (auth.profile.personal_policy as Record<string, unknown> | null) ?? {};

  const personalPolicy = {
    ...existingPolicy,
    office_start_time: normalize(input.officeStartTime),
    office_close_time: normalize(input.officeCloseTime),
    required_daily_hours: Math.min(24, Math.max(1, Number(input.requiredDailyHours) || 8)),
    grace_period_minutes: Math.min(180, Math.max(0, Number(input.gracePeriodMinutes) || 15)),
    weekly_off_days: input.weeklyOffDays.filter((d) => d >= 0 && d <= 6),
    cycle_type: input.cycleType === "CUSTOM" ? "CUSTOM" : "CALENDAR",
    cycle_start_day: input.cycleType === "CUSTOM" ? cycleStartDay : 1,
  };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ personal_policy: personalPolicy })
    .eq("id", auth.userId);

  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/attendance");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  return { ok: true as const };
}

export async function updateGeofenceSettingsAction(input: {
  enabled: boolean;
  latitude: number | null;
  longitude: number | null;
  radiusMeters: number;
  autoPunch: boolean;
  exitGraceMinutes: number;
}) {
  const auth = await getApiAuthContext();
  if (!auth.ok) return { ok: false as const, error: auth.error };

  if (input.enabled) {
    if (
      input.latitude === null ||
      input.longitude === null ||
      Number.isNaN(input.latitude) ||
      Number.isNaN(input.longitude) ||
      input.latitude < -90 ||
      input.latitude > 90 ||
      input.longitude < -180 ||
      input.longitude > 180
    ) {
      return {
        ok: false as const,
        error: "Please set valid office GPS coordinates before enabling geofence.",
      };
    }
  }

  const radius = Math.min(500, Math.max(50, Math.round(Number(input.radiusMeters) || 100)));
  const grace = Math.min(30, Math.max(1, Math.round(Number(input.exitGraceMinutes) || 5)));

  const existingPolicy =
    (auth.profile.personal_policy as Record<string, unknown> | null) ?? {};

  const updatedPolicy = {
    ...existingPolicy,
    geofence: {
      enabled: Boolean(input.enabled),
      latitude: input.latitude,
      longitude: input.longitude,
      radius_meters: radius,
      auto_punch: Boolean(input.autoPunch),
      exit_grace_minutes: grace,
    },
  };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ personal_policy: updatedPolicy })
    .eq("id", auth.userId);

  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/attendance");
  return { ok: true as const };
}

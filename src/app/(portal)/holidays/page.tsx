import { createClient } from "@/lib/supabase/server";
import {
  getActivePolicyAndOrgSettings,
  getAuthenticatedContext,
} from "@/lib/security/rbac";
import { getTodayISTDate } from "@/lib/calculations/ist-time";
import type { HolidayRecord } from "@/types/portal";
import { HolidaysClient } from "@/components/holidays/holidays-client";

export default async function HolidaysPage() {
  const { userId, profile } = await getAuthenticatedContext();
  const { orgSettings } = await getActivePolicyAndOrgSettings();
  const supabase = await createClient();

  const { data } = await supabase
    .from("holiday_records")
    .select("*")
    .or(`is_org_wide.eq.true,applicable_user_id.eq.${userId}`)
    .order("holiday_date", { ascending: true });

  return (
    <HolidaysClient
      todayIST={getTodayISTDate()}
      holidays={(data as HolidayRecord[]) ?? []}
      isAdmin={profile.role === "ADMIN"}
      allowPersonalHolidays={orgSettings.allow_user_personal_holidays}
    />
  );
}

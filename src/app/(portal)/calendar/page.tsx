import { getAuthenticatedContext } from "@/lib/security/rbac";
import { getAttendanceCycle } from "@/lib/calculations/attendance-cycle";
import { getCurrentMonthYearIST, getTodayISTDate } from "@/lib/calculations/ist-time";
import { fetchUserMonthlyBundle } from "@/lib/data/portal-queries";
import { CalendarClient } from "@/components/calendar/calendar-client";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const { userId, profile } = await getAuthenticatedContext();
  const params = await searchParams;
  const current = getCurrentMonthYearIST();

  const isCustomCycle =
    profile.account_type === "PERSONAL" &&
    profile.personal_policy?.cycle_type === "CUSTOM" &&
    (profile.personal_policy?.cycle_start_day ?? 1) > 1;

  const defaultCycle = isCustomCycle
    ? getAttendanceCycle(
        new Date(`${getTodayISTDate()}T12:00:00Z`),
        "CUSTOM",
        profile.personal_policy?.cycle_start_day ?? 26
      )
    : null;

  const year = Number(params.year) || defaultCycle?.year || current.year;
  const rawMonth = Number(params.month) || defaultCycle?.month || current.month;
  const month = Math.min(12, Math.max(1, rawMonth));

  const bundle = await fetchUserMonthlyBundle(userId, year, month, profile);

  return (
    <CalendarClient
      year={year}
      month={month}
      monthLabel={bundle.summary.monthLabel}
      resolvedDays={bundle.resolvedDays}
      siteVisits={bundle.siteVisits}
      travelRecords={bundle.travelRecords}
      allowUserEdit={bundle.orgSettings.allow_user_attendance_edit}
      isAdmin={profile.role === "ADMIN"}
      isPersonal={profile.account_type === "PERSONAL"}
      defaultStartTime={(bundle.policy.office_start_time ?? "09:30:00").slice(0, 5)}
      defaultEndTime={(bundle.policy.office_close_time ?? "18:30:00").slice(0, 5)}
    />
  );
}

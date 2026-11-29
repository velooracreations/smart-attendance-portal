import { getAuthenticatedContext } from "@/lib/security/rbac";
import { getCurrentMonthYearIST } from "@/lib/calculations/ist-time";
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

  const year = Number(params.year) || current.year;
  const rawMonth = Number(params.month) || current.month;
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
    />
  );
}

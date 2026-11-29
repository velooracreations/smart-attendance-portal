import { getAuthenticatedContext } from "@/lib/security/rbac";
import { getCurrentMonthYearIST } from "@/lib/calculations/ist-time";
import { fetchUserMonthlyBundle } from "@/lib/data/portal-queries";
import { AttendanceClient } from "@/components/attendance/attendance-client";

export default async function AttendancePage() {
  const { userId, profile } = await getAuthenticatedContext();
  const { year, month } = getCurrentMonthYearIST();
  const bundle = await fetchUserMonthlyBundle(userId, year, month);

  return (
    <AttendanceClient
      todayIST={bundle.todayIST}
      records={bundle.records}
      allowUserEdit={bundle.orgSettings.allow_user_attendance_edit}
      isAdmin={profile.role === "ADMIN"}
      employeeName={profile.full_name}
    />
  );
}

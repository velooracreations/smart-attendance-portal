import { createClient } from "@/lib/supabase/server";
import { requireAdminContext } from "@/lib/security/rbac";
import { getTodayISTDate } from "@/lib/calculations/ist-time";
import type { AttendanceRecord, Profile } from "@/types/portal";
import { AdminAttendanceClient } from "@/components/admin/admin-attendance-client";

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  await requireAdminContext();
  const params = await searchParams;
  const selectedDate = params.date || getTodayISTDate();
  const supabase = await createClient();

  const [{ data: employees }, { data: records }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .order("full_name", { ascending: true }),
    supabase
      .from("attendance_records")
      .select("*")
      .eq("attendance_date", selectedDate),
  ]);

  return (
    <AdminAttendanceClient
      selectedDate={selectedDate}
      employees={(employees as Profile[]) ?? []}
      records={(records as AttendanceRecord[]) ?? []}
    />
  );
}

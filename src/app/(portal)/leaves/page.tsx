import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedContext } from "@/lib/security/rbac";
import { getTodayISTDate } from "@/lib/calculations/ist-time";
import type { LeaveApplication } from "@/types/portal";
import { LeavesClient } from "@/components/leaves/leaves-client";

export default async function LeavesPage() {
  const { userId, profile } = await getAuthenticatedContext();
  const supabase = await createClient();

  const { data } = await supabase
    .from("leave_applications")
    .select("*")
    .eq("user_id", userId)
    .order("applied_at", { ascending: false });

  return (
    <LeavesClient
      userId={userId}
      todayIST={getTodayISTDate()}
      leaves={(data as LeaveApplication[]) ?? []}
      isPersonal={profile.account_type === "PERSONAL"}
    />
  );
}

import { createClient } from "@/lib/supabase/server";
import { requireAdminContext } from "@/lib/security/rbac";
import type { LeaveApplication } from "@/types/portal";
import { AdminLeavesClient } from "@/components/admin/admin-leaves-client";

export default async function AdminLeavesPage() {
  await requireAdminContext();
  const supabase = await createClient();

  const { data } = await supabase
    .from("leave_applications")
    .select(
      "*, profile:profiles!leave_applications_user_id_fkey(id, full_name, email, employee_id, department)"
    )
    .order("status", { ascending: false })
    .order("applied_at", { ascending: false });

  return <AdminLeavesClient leaves={(data as LeaveApplication[]) ?? []} />;
}

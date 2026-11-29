import { createClient } from "@/lib/supabase/server";
import { requireAdminContext } from "@/lib/security/rbac";
import type { ExpenseRecord } from "@/types/portal";
import { AdminExpensesClient } from "@/components/admin/admin-expenses-client";

export default async function AdminExpensesPage() {
  await requireAdminContext();
  const supabase = await createClient();

  const { data } = await supabase
    .from("expense_records")
    .select(
      "*, profile:profiles!expense_records_user_id_fkey(id, full_name, email, employee_id, department)"
    )
    .order("approval_status", { ascending: false })
    .order("expense_date", { ascending: false });

  return <AdminExpensesClient expenses={(data as ExpenseRecord[]) ?? []} />;
}

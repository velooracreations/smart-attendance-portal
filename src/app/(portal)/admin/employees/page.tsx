import { createClient } from "@/lib/supabase/server";
import { requireAdminContext } from "@/lib/security/rbac";
import type { Profile } from "@/types/portal";
import { EmployeesClient } from "@/components/admin/employees-client";

export default async function AdminEmployeesPage() {
  await requireAdminContext();
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  return <EmployeesClient employees={(data as Profile[]) ?? []} />;
}

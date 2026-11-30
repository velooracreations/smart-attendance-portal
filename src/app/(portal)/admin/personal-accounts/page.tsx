import { createClient } from "@/lib/supabase/server";
import { requireAdminContext } from "@/lib/security/rbac";
import type { Profile } from "@/types/portal";
import { PersonalAccountsClient } from "@/components/admin/personal-accounts-client";

export const metadata = {
  title: "Personal Accounts Directory | Super Admin",
  description:
    "View and manage registered personal accounts, contact details, and account statuses.",
};

export default async function AdminPersonalAccountsPage() {
  const { profile } = await requireAdminContext();
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("account_type", "PERSONAL")
    .order("created_at", { ascending: false });

  return (
    <PersonalAccountsClient
      personalUsers={(data as Profile[]) ?? []}
      currentAdminEmail={profile.email}
    />
  );
}

import {
  getActivePolicyAndOrgSettings,
  requireAdminContext,
} from "@/lib/security/rbac";
import { AdminSettingsClient } from "@/components/admin/admin-settings-client";

export default async function AdminSettingsPage() {
  const { userId } = await requireAdminContext();
  const { policy, orgSettings } = await getActivePolicyAndOrgSettings();

  return (
    <AdminSettingsClient
      userId={userId}
      orgSettings={orgSettings}
      policy={policy}
    />
  );
}

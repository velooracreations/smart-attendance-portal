import { getAuthenticatedContext } from "@/lib/security/rbac";
import { SettingsClient } from "@/components/profile/settings-client";

export default async function SettingsPage() {
  const { profile } = await getAuthenticatedContext();
  return <SettingsClient profile={profile} />;
}

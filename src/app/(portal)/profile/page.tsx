import { getAuthenticatedContext } from "@/lib/security/rbac";
import { ProfileClient } from "@/components/profile/profile-client";

export default async function ProfilePage() {
  const { profile } = await getAuthenticatedContext();
  return <ProfileClient profile={profile} />;
}

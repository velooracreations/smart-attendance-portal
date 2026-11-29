import { createClient } from "@/lib/supabase/server";
import {
  getActivePolicyAndOrgSettings,
  getAuthenticatedContext,
} from "@/lib/security/rbac";
import { PortalShell } from "@/components/layout/portal-shell";
import type { PortalNotification } from "@/types/portal";

export const dynamic = "force-dynamic";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId, profile } = await getAuthenticatedContext();
  const { orgSettings } = await getActivePolicyAndOrgSettings(profile);

  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <PortalShell
      profile={profile}
      orgSettings={orgSettings}
      initialNotifications={(notifications as PortalNotification[]) ?? []}
    >
      {children}
    </PortalShell>
  );
}

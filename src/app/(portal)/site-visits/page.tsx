import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedContext } from "@/lib/security/rbac";
import { getTodayISTDate } from "@/lib/calculations/ist-time";
import type { SiteVisit } from "@/types/portal";
import { SiteVisitsClient } from "@/components/travel/site-visits-client";

export default async function SiteVisitsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { userId } = await getAuthenticatedContext();
  const params = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("site_visits")
    .select("*")
    .eq("user_id", userId)
    .order("visit_date", { ascending: false });

  const initialDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : getTodayISTDate();

  return (
    <SiteVisitsClient
      userId={userId}
      todayIST={initialDate}
      visits={(data as SiteVisit[]) ?? []}
    />
  );
}

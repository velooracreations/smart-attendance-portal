import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedContext } from "@/lib/security/rbac";
import { getTodayISTDate } from "@/lib/calculations/ist-time";
import type { SiteVisit, TravelRecord } from "@/types/portal";
import { TravelClient } from "@/components/travel/travel-client";

export default async function TravelPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { userId } = await getAuthenticatedContext();
  const params = await searchParams;
  const supabase = await createClient();

  const [{ data: travelData }, { data: siteVisitData }] = await Promise.all([
    supabase
      .from("travel_records")
      .select("*")
      .eq("user_id", userId)
      .order("travel_date", { ascending: false }),
    supabase
      .from("site_visits")
      .select("*")
      .eq("user_id", userId)
      .order("visit_date", { ascending: false })
      .limit(50),
  ]);

  const initialDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : getTodayISTDate();

  return (
    <TravelClient
      todayIST={initialDate}
      travels={(travelData as TravelRecord[]) ?? []}
      siteVisits={(siteVisitData as SiteVisit[]) ?? []}
    />
  );
}

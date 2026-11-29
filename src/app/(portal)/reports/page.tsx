import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedContext } from "@/lib/security/rbac";
import { getCurrentMonthYearIST } from "@/lib/calculations/ist-time";
import { fetchUserMonthlyBundle } from "@/lib/data/portal-queries";
import type { Profile } from "@/types/portal";
import { ReportsClient } from "@/components/reports/reports-client";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string; userId?: string }>;
}) {
  const { userId, profile } = await getAuthenticatedContext();
  const params = await searchParams;
  const current = getCurrentMonthYearIST();

  const year = Number(params.year) || current.year;
  const month = Math.min(12, Math.max(1, Number(params.month) || current.month));

  const isAdmin = profile.role === "ADMIN";
  const targetUserId = isAdmin && params.userId ? params.userId : userId;

  const supabase = await createClient();
  let targetProfile = profile;
  let allEmployees: Profile[] | undefined;

  if (isAdmin) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .order("full_name", { ascending: true });
    allEmployees = (profiles as Profile[]) ?? [];
    targetProfile =
      allEmployees.find((p) => p.id === targetUserId) ?? profile;
  }

  const bundle = await fetchUserMonthlyBundle(
    targetProfile.id,
    year,
    month,
    targetProfile
  );

  return (
    <ReportsClient
      orgSettings={bundle.orgSettings}
      employee={targetProfile}
      allEmployees={allEmployees}
      selectedUserId={targetProfile.id}
      year={year}
      month={month}
      summary={bundle.summary}
      resolvedDays={bundle.resolvedDays}
      records={bundle.records}
      leaves={bundle.leaves}
      siteVisits={bundle.siteVisits}
      travels={bundle.travelRecords}
      expenses={bundle.expenses}
    />
  );
}

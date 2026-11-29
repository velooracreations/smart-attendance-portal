import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getApiAuthContext } from "@/lib/security/rbac";
import { fetchUserMonthlyBundle } from "@/lib/data/portal-queries";
import { getCurrentMonthYearIST } from "@/lib/calculations/ist-time";
import type { Profile } from "@/types/portal";

export async function GET(request: Request) {
  const auth = await getApiAuthContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.profile.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Administrator access required" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const current = getCurrentMonthYearIST();
  const year = Number(searchParams.get("year")) || current.year;
  const month = Math.min(
    12,
    Math.max(1, Number(searchParams.get("month")) || current.month)
  );

  const supabase = await createClient();
  const { data: employees } = await supabase
    .from("profiles")
    .select("*")
    .order("full_name", { ascending: true });

  const rows = await Promise.all(
    ((employees as Profile[]) ?? []).map(async (emp) => {
      const bundle = await fetchUserMonthlyBundle(emp.id, year, month);
      return {
        employeeId: emp.employee_id || "—",
        fullName: emp.full_name,
        email: emp.email,
        department: emp.department || "General",
        summary: bundle.summary,
      };
    })
  );

  return NextResponse.json({ year, month, employees: rows });
}

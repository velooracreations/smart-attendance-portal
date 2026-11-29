import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedContext } from "@/lib/security/rbac";
import { getTodayISTDate } from "@/lib/calculations/ist-time";
import type { ExpenseRecord, TravelRecord } from "@/types/portal";
import { ExpensesClient } from "@/components/travel/expenses-client";

export default async function ExpensesPage() {
  const { userId, profile } = await getAuthenticatedContext();
  const supabase = await createClient();

  const [{ data: expenseData }, { data: travelData }] = await Promise.all([
    supabase
      .from("expense_records")
      .select("*")
      .eq("user_id", userId)
      .order("expense_date", { ascending: false }),
    supabase
      .from("travel_records")
      .select("*")
      .eq("user_id", userId)
      .order("travel_date", { ascending: false })
      .limit(50),
  ]);

  return (
    <ExpensesClient
      userId={userId}
      todayIST={getTodayISTDate()}
      expenses={(expenseData as ExpenseRecord[]) ?? []}
      travels={(travelData as TravelRecord[]) ?? []}
      isPersonal={profile.account_type === "PERSONAL"}
    />
  );
}

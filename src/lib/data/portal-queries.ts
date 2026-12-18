import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCycleForEndMonth } from "@/lib/calculations/attendance-cycle";
import { getMonthDatesIST, getTodayISTDate } from "@/lib/calculations/ist-time";
import {
  calculateMonthlyAttendance,
  resolveMonthDays,
} from "@/lib/calculations/monthly-engine";
import { getActivePolicyAndOrgSettings } from "@/lib/security/rbac";
import type {
  AttendanceRecord,
  AttendanceSession,
  ExpenseRecord,
  HolidayRecord,
  LeaveApplication,
  SiteVisit,
  TravelRecord,
} from "@/types/portal";

export const fetchUserMonthlyBundle = cache(async (
  userId: string,
  year: number,
  month: number,
  profile?: import("@/types/portal").Profile | null
) => {
  const supabase = await createClient();
  const isCustomCycle =
    profile?.account_type === "PERSONAL" &&
    profile.personal_policy?.cycle_type === "CUSTOM" &&
    (profile.personal_policy?.cycle_start_day ?? 1) > 1;

  const customCycle = isCustomCycle
    ? getCycleForEndMonth(
        year,
        month,
        "CUSTOM",
        profile?.personal_policy?.cycle_start_day ?? 26
      )
    : null;

  const dateRange = customCycle
    ? { startDate: customCycle.startDate, endDate: customCycle.endDate }
    : undefined;

  const dates = getMonthDatesIST(year, month);
  const startDate = customCycle ? customCycle.startDate : dates[0];
  const endDate = customCycle ? customCycle.endDate : dates[dates.length - 1];
  const todayIST = getTodayISTDate();

  const [
    { policy, orgSettings },
    { data: attendanceRows },
    { data: sessionRows },
    { data: holidayRows },
    { data: leaveRows },
    { data: siteVisitRows },
    { data: travelRows },
    { data: expenseRows },
  ] = await Promise.all([
    getActivePolicyAndOrgSettings(profile),
    supabase
      .from("attendance_records")
      .select("*")
      .eq("user_id", userId)
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate)
      .order("attendance_date", { ascending: false }),
    supabase
      .from("attendance_sessions")
      .select("*")
      .eq("user_id", userId)
      .gte("session_date", startDate)
      .lte("session_date", endDate)
      .order("check_in_at", { ascending: true }),
    supabase
      .from("holiday_records")
      .select("*")
      .gte("holiday_date", startDate)
      .lte("holiday_date", endDate)
      .or(`is_org_wide.eq.true,applicable_user_id.eq.${userId}`)
      .order("holiday_date", { ascending: true }),
    supabase
      .from("leave_applications")
      .select("*")
      .eq("user_id", userId)
      .lte("from_date", endDate)
      .gte("to_date", startDate)
      .order("applied_at", { ascending: false }),
    supabase
      .from("site_visits")
      .select("*")
      .eq("user_id", userId)
      .gte("visit_date", startDate)
      .lte("visit_date", endDate)
      .order("visit_date", { ascending: false }),
    supabase
      .from("travel_records")
      .select("*")
      .eq("user_id", userId)
      .gte("travel_date", startDate)
      .lte("travel_date", endDate)
      .order("travel_date", { ascending: false }),
    supabase
      .from("expense_records")
      .select("*")
      .eq("user_id", userId)
      .gte("expense_date", startDate)
      .lte("expense_date", endDate)
      .order("expense_date", { ascending: false }),
  ]);

  const sessionsByRecord = new Map<string, AttendanceSession[]>();
  for (const s of (sessionRows as AttendanceSession[]) ?? []) {
    const list = sessionsByRecord.get(s.attendance_record_id) ?? [];
    list.push(s);
    sessionsByRecord.set(s.attendance_record_id, list);
  }

  const records = ((attendanceRows as AttendanceRecord[]) ?? []).map((r) => ({
    ...r,
    sessions: sessionsByRecord.get(r.id) ?? [],
  }));

  const holidays = (holidayRows as HolidayRecord[]) ?? [];
  const leaves = (leaveRows as LeaveApplication[]) ?? [];
  const siteVisits = (siteVisitRows as SiteVisit[]) ?? [];
  const travelRecords = (travelRows as TravelRecord[]) ?? [];
  const expenses = (expenseRows as ExpenseRecord[]) ?? [];

  const summary = calculateMonthlyAttendance({
    year,
    month,
    records,
    holidays,
    leaves,
    siteVisits,
    travelRecords,
    expenses,
    policy,
    orgSettings,
    todayIST,
    dateRange,
  });

  if (customCycle) {
    summary.monthLabel = customCycle.label;
  }

  const resolvedDays = resolveMonthDays({
    year,
    month,
    records,
    holidays,
    leaves,
    siteVisits,
    travelRecords,
    orgSettings,
    todayIST,
    dateRange,
  });

  return {
    todayIST,
    policy,
    orgSettings,
    records,
    holidays,
    leaves,
    siteVisits,
    travelRecords,
    expenses,
    summary,
    resolvedDays,
  };
});

import { eachDayOfInterval, format, parseISO } from "date-fns";
import type {
  AttendancePolicy,
  AttendanceRecord,
  AttendanceStatus,
  ExpenseRecord,
  HolidayRecord,
  LeaveApplication,
  MonthlyCalculationSummary,
  OrganizationSettings,
  SiteVisit,
  TravelRecord,
} from "@/types/portal";
import { getDatesInRangeIST, getISTDayOfWeek, getMonthDatesIST } from "./ist-time";

export interface DailyResolvedDay {
  date: string;
  dayName: string;
  effectiveStatus: AttendanceStatus | "UNMARKED";
  record: AttendanceRecord | null;
  holiday: HolidayRecord | null;
  approvedLeave: LeaveApplication | null;
  isWeeklyOff: boolean;
  siteVisitsCount: number;
  travelCount: number;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * Resolves every calendar day in a month cleanly without double-counting:
 * Priority order for day classification when reconciling records, holidays, weekly offs, and leaves:
 * 1. Explicit attendance_record status (if present)
 * 2. Holiday record (org-wide or user's personal holiday)
 * 3. Weekly off day from organization_settings
 * 4. APPROVED leave application covering that date (PENDING / REJECTED are never counted)
 * 5. Otherwise UNMARKED (or ABSENT if date <= todayIST and not unmarked)
 *
 * @param dateRange  Optional explicit date range (startDate, endDate as yyyy-MM-dd) for custom
 *                   attendance cycles. When provided, overrides the standard calendar month.
 */
export function resolveMonthDays(params: {
  year: number;
  month: number;
  records: AttendanceRecord[];
  holidays: HolidayRecord[];
  leaves: LeaveApplication[];
  siteVisits: SiteVisit[];
  travelRecords: TravelRecord[];
  orgSettings: Pick<OrganizationSettings, "weekly_off_days">;
  todayIST: string;
  /** Optional custom date range for non-calendar attendance cycles. */
  dateRange?: { startDate: string; endDate: string };
}): DailyResolvedDay[] {
  const {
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
  } = params;

  // Use custom date range (for non-calendar cycles) or standard calendar month
  const dates = dateRange
    ? getDatesInRangeIST(dateRange.startDate, dateRange.endDate)
    : getMonthDatesIST(year, month);
  const recordMap = new Map(records.map((r) => [r.attendance_date, r]));
  const holidayMap = new Map(holidays.map((h) => [h.holiday_date, h]));

  // Only APPROVED leaves count
  const approvedLeaveDateMap = new Map<string, LeaveApplication>();
  for (const leave of leaves) {
    if (leave.status !== "APPROVED") continue;
    try {
      const days = eachDayOfInterval({
        start: parseISO(leave.from_date),
        end: parseISO(leave.to_date),
      });
      for (const d of days) {
        const key = format(d, "yyyy-MM-dd");
        approvedLeaveDateMap.set(key, leave);
      }
    } catch {
      // Ignore malformed interval
    }
  }

  const visitCountMap = new Map<string, number>();
  for (const sv of siteVisits) {
    visitCountMap.set(sv.visit_date, (visitCountMap.get(sv.visit_date) ?? 0) + 1);
  }

  const travelCountMap = new Map<string, number>();
  for (const tr of travelRecords) {
    travelCountMap.set(tr.travel_date, (travelCountMap.get(tr.travel_date) ?? 0) + 1);
  }

  const weeklyOffSet = new Set(orgSettings.weekly_off_days ?? [0]);

  return dates.map((date) => {
    const record = recordMap.get(date) ?? null;
    const holiday = holidayMap.get(date) ?? null;
    const approvedLeave = approvedLeaveDateMap.get(date) ?? null;
    const dayOfWeek = getISTDayOfWeek(date);
    const isWeeklyOff = weeklyOffSet.has(dayOfWeek);

    let effectiveStatus: AttendanceStatus | "UNMARKED" = "UNMARKED";

    if (holiday) {
      effectiveStatus = "HOLIDAY";
    } else if (isWeeklyOff) {
      effectiveStatus = "WEEKLY_OFF";
    } else if (approvedLeave && (!record || record.status === "ABSENT")) {
      if (
        approvedLeave.duration_type === "HALF_DAY" ||
        approvedLeave.leave_type === "HALF_DAY"
      ) {
        effectiveStatus = "HALF_DAY";
      } else if (
        approvedLeave.duration_type === "SHORT_LEAVE" ||
        approvedLeave.leave_type === "SHORT_LEAVE" ||
        approvedLeave.leave_type === "EARLY_LEAVE"
      ) {
        effectiveStatus = record ? record.status : "HALF_DAY";
      } else if (approvedLeave.leave_type === "UNPAID") {
        effectiveStatus = "UNPAID_LEAVE";
      } else {
        effectiveStatus = "PAID_LEAVE";
      }
    } else if (record) {
      effectiveStatus = record.status;
    } else if (date < todayIST) {
      // Past working day with no attendance, holiday, weekly off, or approved leave
      effectiveStatus = "UNMARKED";
    }

    return {
      date,
      dayName: format(parseISO(date), "EEE"),
      effectiveStatus,
      record,
      holiday,
      approvedLeave,
      isWeeklyOff,
      siteVisitsCount: visitCountMap.get(date) ?? 0,
      travelCount: travelCountMap.get(date) ?? 0,
    };
  });
}

/**
 * Pure, deterministic Monthly Attendance Calculation Engine.
 *
 * Pass `dateRange` for personal users who have a custom attendance cycle
 * (e.g. 26th-25th). The engine will count only days within that range.
 */
export function calculateMonthlyAttendance(params: {
  year: number;
  month: number; // 1-12
  records: AttendanceRecord[];
  holidays: HolidayRecord[];
  leaves: LeaveApplication[];
  siteVisits: SiteVisit[];
  travelRecords: TravelRecord[];
  expenses: ExpenseRecord[];
  policy: AttendancePolicy;
  orgSettings: Pick<OrganizationSettings, "weekly_off_days">;
  todayIST: string;
  /** Optional custom date range for personal users with a non-calendar cycle. */
  dateRange?: { startDate: string; endDate: string };
}): MonthlyCalculationSummary {
  const {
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
  } = params;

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

  const totalCalendarDays = resolvedDays.length;

  let holidaysCount = 0;
  let weeklyOffsCount = 0;
  let presentDays = 0;
  let wfhDays = 0;
  let siteVisitDays = 0;
  let halfDays = 0;
  let paidLeaves = 0;
  let unpaidLeaves = 0;
  let absentDays = 0;
  let lateArrivalCount = 0;
  let earlyLeaveCount = 0;
  let totalWorkingMinutes = 0;
  let totalOvertimeMinutes = 0;

  const requiredDailyMinutes = Math.round(Number(policy.required_daily_hours) * 60);

  for (const day of resolvedDays) {
    switch (day.effectiveStatus) {
      case "HOLIDAY":
        holidaysCount += 1;
        break;
      case "WEEKLY_OFF":
        weeklyOffsCount += 1;
        break;
      case "PRESENT":
        presentDays += 1;
        break;
      case "WORK_FROM_HOME":
        wfhDays += 1;
        break;
      case "SITE_VISIT":
        siteVisitDays += 1;
        break;
      case "HALF_DAY":
        halfDays += 1;
        break;
      case "PAID_LEAVE":
        paidLeaves += 1;
        break;
      case "UNPAID_LEAVE":
        unpaidLeaves += 1;
        break;
      case "ABSENT":
        absentDays += 1;
        break;
      case "UNMARKED":
        // Unmarked days in the past or future are not double-counted as present or leave
        break;
    }

    if (day.record) {
      const isOffOrLeave = [
        "HOLIDAY",
        "WEEKLY_OFF",
        "PAID_LEAVE",
        "UNPAID_LEAVE",
      ].includes(day.effectiveStatus);
      if (!isOffOrLeave) {
        if (day.record.is_late) lateArrivalCount += 1;
        if (day.record.is_early_departure) earlyLeaveCount += 1;
      }
      totalWorkingMinutes += day.record.total_working_minutes || 0;
      if (
        policy.overtime_enabled &&
        (day.record.total_working_minutes || 0) > requiredDailyMinutes
      ) {
        totalOvertimeMinutes += day.record.total_working_minutes - requiredDailyMinutes;
      }
    }
  }

  // Scheduled working days exclude Holidays and Weekly Offs
  const totalScheduledWorkingDays = Math.max(
    0,
    totalCalendarDays - holidaysCount - weeklyOffsCount
  );

  const presentUnitWeight = Number(policy.present_unit ?? 1);
  const halfDayUnitWeight = Number(policy.half_day_unit ?? 0.5);
  const paidLeaveUnitWeight = Number(policy.paid_leave_unit ?? 1);
  const unpaidLeaveUnitWeight = Number(policy.unpaid_leave_unit ?? 1);

  const effectivePresentDayCount =
    presentDays +
    (policy.wfh_counts_as_present ? wfhDays : 0) +
    (policy.site_visit_counts_as_present ? siteVisitDays : 0);

  const presentUnits = Number(
    (effectivePresentDayCount * presentUnitWeight + halfDays * halfDayUnitWeight).toFixed(2)
  );
  const paidLeaveUnits = Number((paidLeaves * paidLeaveUnitWeight).toFixed(2));
  const unpaidLeaveUnits = Number((unpaidLeaves * unpaidLeaveUnitWeight).toFixed(2));

  const attendanceNumerator = Number((presentUnits + paidLeaveUnits).toFixed(2));
  const physicalNumerator = presentUnits;

  const attendancePercentage =
    totalScheduledWorkingDays > 0
      ? Number(
          Math.min(100, (attendanceNumerator / totalScheduledWorkingDays) * 100).toFixed(2)
        )
      : 0;

  const physicalPresencePercentage =
    totalScheduledWorkingDays > 0
      ? Number(
          Math.min(100, (physicalNumerator / totalScheduledWorkingDays) * 100).toFixed(2)
        )
      : 0;

  // Travel & Site Visit totals (separate from attendance days — never double-counted as attendance days)
  const totalSiteVisits = siteVisits.length;
  const travelDaySet = new Set(travelRecords.map((t) => t.travel_date));
  const totalTravelDays = travelDaySet.size;
  const totalTravelDistanceKm = Number(
    travelRecords.reduce((acc, t) => acc + Number(t.distance_km || 0), 0).toFixed(2)
  );

  const totalExpensesAmount = Number(
    expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0).toFixed(2)
  );
  const approvedExpensesAmount = Number(
    expenses
      .filter((e) => e.approval_status === "APPROVED")
      .reduce((acc, e) => acc + Number(e.amount || 0), 0)
      .toFixed(2)
  );

  return {
    year,
    month,
    monthLabel: dateRange
      ? `${dateRange.startDate} – ${dateRange.endDate}`
      : `${MONTH_NAMES[month - 1] ?? "Month"} ${year}`,
    totalCalendarDays,
    totalScheduledWorkingDays,
    presentDays: effectivePresentDayCount,
    wfhDays,
    siteVisitDays,
    halfDays,
    paidLeaves,
    unpaidLeaves,
    holidays: holidaysCount,
    weeklyOffs: weeklyOffsCount,
    absentDays,
    lateArrivalCount,
    earlyLeaveCount,
    totalWorkingMinutes,
    totalWorkingHours: Number((totalWorkingMinutes / 60).toFixed(2)),
    totalOvertimeMinutes,
    totalOvertimeHours: Number((totalOvertimeMinutes / 60).toFixed(2)),
    totalSiteVisits,
    totalTravelDays,
    totalTravelDistanceKm,
    totalExpensesAmount,
    approvedExpensesAmount,
    presentUnits,
    paidLeaveUnits,
    unpaidLeaveUnits,
    attendancePercentage,
    physicalPresencePercentage,
    formulaBreakdown: {
      presentUnitWeight,
      halfDayUnitWeight,
      paidLeaveUnitWeight,
      unpaidLeaveUnitWeight,
      wfhCountsAsPresent: policy.wfh_counts_as_present,
      siteVisitCountsAsPresent: policy.site_visit_counts_as_present,
      attendanceNumerator,
      physicalNumerator,
      denominator: totalScheduledWorkingDays,
    },
  };
}

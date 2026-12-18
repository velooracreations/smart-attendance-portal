import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CalendarCheck2,
  CalendarDays,
  Car,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MapPin,
  Palmtree,
  Plus,
  Receipt,
  Route,
  Sparkles,
  TimerOff,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { getAuthenticatedContext } from "@/lib/security/rbac";
import {
  formatISTDateLabel,
  getCurrentMonthYearIST,
} from "@/lib/calculations/ist-time";
import { fetchUserMonthlyBundle } from "@/lib/data/portal-queries";
import { formatCurrencyINR } from "@/lib/utils";
import { TodayAttendanceWidget } from "@/components/dashboard/today-attendance-widget";
import { AttendanceTrendChart } from "@/components/dashboard/attendance-trend-chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ApprovalStatusBadge,
  AttendanceStatusBadge,
} from "@/components/ui/status-badge";

export default async function DashboardPage() {
  const { userId, profile } = await getAuthenticatedContext();
  const { year, month } = getCurrentMonthYearIST();

  const bundle = await fetchUserMonthlyBundle(userId, year, month, profile);
  const {
    todayIST,
    records,
    leaves,
    siteVisits,
    travelRecords,
    expenses,
    summary,
    resolvedDays,
  } = bundle;

  const todayRecord =
    records.find((r) => r.attendance_date === todayIST) ?? null;

  // Build unified Recent Activities list
  const recentActivities = [
    ...records.slice(0, 4).map((r) => ({
      id: `att-${r.id}`,
      type: "Attendance",
      title: `Attendance: ${r.status.replaceAll("_", " ")}`,
      date: r.attendance_date,
      href: "/attendance",
      badge: <AttendanceStatusBadge status={r.status} />,
      remarks: r.remarks,
    })),
    ...leaves.slice(0, 3).map((l) => ({
      id: `leave-${l.id}`,
      type: "Leave",
      title: `${l.leave_type.replaceAll("_", " ")} (${l.total_days}d)`,
      date: l.from_date,
      href: "/leaves",
      badge: <ApprovalStatusBadge status={l.status} />,
      remarks: l.reason,
    })),
    ...siteVisits.slice(0, 2).map((sv) => ({
      id: `sv-${sv.id}`,
      type: "Site Visit",
      title: `${sv.company_name} — ${sv.site_location}`,
      date: sv.visit_date,
      href: "/site-visits",
      badge: (
        <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 rounded-full">
          {sv.visit_status}
        </span>
      ),
      remarks: sv.visit_purpose,
    })),
    ...travelRecords.slice(0, 2).map((tr) => ({
      id: `tr-${tr.id}`,
      type: "Travel",
      title: `${tr.starting_location} → ${tr.destination} (${tr.distance_km} km)`,
      date: tr.travel_date,
      href: "/travel",
      badge: (
        <span className="text-[11px] font-semibold text-[#2563EB] bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 rounded-full">
          {tr.travel_mode.replaceAll("_", " ")}
        </span>
      ),
      remarks: tr.travel_purpose,
    })),
    ...expenses.slice(0, 2).map((ex) => ({
      id: `ex-${ex.id}`,
      type: "Expense",
      title: `${ex.category} · ${formatCurrencyINR(ex.amount)}`,
      date: ex.expense_date,
      href: "/expenses",
      badge: <ApprovalStatusBadge status={ex.approval_status} />,
      remarks: ex.description,
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);

  const currentHourIST = parseInt(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
    10
  );
  const greeting =
    currentHourIST < 12
      ? "Good morning"
      : currentHourIST < 17
        ? "Good afternoon"
        : "Good evening";

  const isCurrentlyWorking = todayRecord?.sessions?.some((s) => !s.check_out_at);
  const todayResolved = resolvedDays.find((d) => d.date === todayIST);
  const todayStatus = todayResolved?.effectiveStatus;
  const isOffDay = todayStatus === "WEEKLY_OFF";
  const isHoliday = todayStatus === "HOLIDAY";
  const isOnLeave = todayStatus === "PAID_LEAVE" || Boolean(todayResolved?.approvedLeave);

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Aesthetic Greeting & Quick Action Hero Bar */}
      <div className="flex flex-col gap-4 bg-gradient-to-r from-white via-blue-50/20 to-slate-50/50 p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#2563EB] text-white font-black text-base shrink-0 shadow-xs">
              {profile.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#0F172A] tracking-tight truncate">
                  {greeting}, {profile.full_name}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#2563EB] border border-blue-200/80 shrink-0">
                  <Sparkles className="h-3 w-3 text-[#2563EB]" />
                  {profile.account_type === "PERSONAL" ? "Personal Mode" : "Organization"}
                </span>
                {isCurrentlyWorking ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Working Now
                  </span>
                ) : todayRecord?.sessions?.length || todayRecord?.check_in_at ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    Logged Today
                  </span>
                ) : isOnLeave ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 shrink-0">
                    <Briefcase className="h-3 w-3 text-purple-600" />
                    On Approved Leave
                  </span>
                ) : isHoliday ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-pink-50 text-pink-700 border border-pink-200 shrink-0">
                    <span>🎉</span>
                    Holiday{todayResolved?.holiday?.holiday_name ? ` · ${todayResolved.holiday.holiday_name}` : ""}
                  </span>
                ) : isOffDay ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                    <CalendarDays className="h-3 w-3 text-blue-600" />
                    Weekly Off
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                    <Clock className="h-3 w-3 text-amber-600" />
                    Awaiting Check-In
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 truncate">
                Active cycle: <span className="font-semibold text-slate-800">{summary.monthLabel}</span>
                {profile.employee_id && (
                  <> · ID: <span className="font-mono text-slate-700">{profile.employee_id}</span></>
                )}
              </p>
            </div>
          </div>

          {/* Desktop quick action buttons */}
          <div className="hidden lg:flex items-center gap-2">
            <Button size="sm" className="rounded-xl shadow-xs transition-transform active:scale-95" asChild>
              <Link href="/attendance">
                <Plus className="h-4 w-4" /> Mark Attendance
              </Link>
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl border-slate-200 shadow-2xs hover:bg-slate-50 transition-transform active:scale-95" asChild>
              <Link href="/leaves">
                <Briefcase className="h-4 w-4 text-purple-600" /> Apply Leave
              </Link>
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl border-slate-200 shadow-2xs hover:bg-slate-50 transition-transform active:scale-95" asChild>
              <Link href="/reports">
                <FileSpreadsheet className="h-4 w-4 text-blue-600" /> Report
              </Link>
            </Button>
          </div>
        </div>

        {/* Mobile & Tablet App Quick Action Chips (Horizontal Scroll Row) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar pt-1 border-t border-slate-100 lg:hidden">
          <Link
            href="/attendance"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 text-white shadow-xs shrink-0 active:scale-95 transition-all"
          >
            <Clock className="h-3.5 w-3.5" />
            Attendance
          </Link>
          <Link
            href="/leaves"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200/80 text-purple-700 shadow-2xs shrink-0 hover:bg-slate-50 active:scale-95 transition-all"
          >
            <Palmtree className="h-3.5 w-3.5 text-purple-600" />
            Apply Leave
          </Link>
          <Link
            href="/calendar"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200/80 text-slate-700 shadow-2xs shrink-0 hover:bg-slate-50 active:scale-95 transition-all"
          >
            <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
            Calendar
          </Link>
          <Link
            href="/site-visits"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200/80 text-teal-700 shadow-2xs shrink-0 hover:bg-slate-50 active:scale-95 transition-all"
          >
            <MapPin className="h-3.5 w-3.5 text-teal-600" />
            Site Visits
          </Link>
          <Link
            href="/travel"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200/80 text-indigo-700 shadow-2xs shrink-0 hover:bg-slate-50 active:scale-95 transition-all"
          >
            <Route className="h-3.5 w-3.5 text-indigo-600" />
            Travel
          </Link>
          <Link
            href="/expenses"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200/80 text-emerald-700 shadow-2xs shrink-0 hover:bg-slate-50 active:scale-95 transition-all"
          >
            <Receipt className="h-3.5 w-3.5 text-emerald-600" />
            Expenses
          </Link>
          <Link
            href="/reports"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200/80 text-slate-700 shadow-2xs shrink-0 hover:bg-slate-50 active:scale-95 transition-all"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" />
            Reports
          </Link>
        </div>
      </div>

      {/* Primary KPI Metrics: Sleek 2x2 on Mobile, 4-Card Showcase on Desktop */}
      <section aria-label="Primary Monthly KPI Metrics">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {/* Card 1: Attendance Percentage */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-blue-50/30 overflow-hidden relative group hover:border-blue-400 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
            <CardContent className="p-3.5 sm:p-5 flex flex-col justify-between h-full space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
                  Attendance Health
                </span>
                <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-xl bg-blue-100 text-[#2563EB] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#172554] tracking-tight">
                    {summary.attendancePercentage}%
                  </p>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200/70 px-2 py-0.5 rounded-full">
                    Target 95%
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 sm:h-2 rounded-full mt-2 overflow-hidden">
                  <div
                    className="bg-[#2563EB] h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, summary.attendancePercentage)}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span>Present: <strong className="text-slate-800">{summary.presentDays}d</strong></span>
                <span>Total: <strong className="text-slate-800">{summary.totalScheduledWorkingDays}d</strong></span>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Total Working Hours */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-emerald-50/30 overflow-hidden relative group hover:border-emerald-400 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
            <CardContent className="p-3.5 sm:p-5 flex flex-col justify-between h-full space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
                  Working Hours
                </span>
                <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                  {summary.totalWorkingHours}
                  <span className="text-sm sm:text-lg font-medium text-slate-500 ml-1">hrs</span>
                </p>
                <p className="text-[10px] sm:text-xs text-emerald-700 font-medium mt-0.5 truncate">
                  Overtime: +{summary.totalOvertimeHours}h
                </p>
              </div>
              <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span>Late: <strong className="text-amber-700">{summary.lateArrivalCount}</strong></span>
                <span>Early: <strong className="text-amber-700">{summary.earlyLeaveCount}</strong></span>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Leaves & Holidays */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-purple-50/30 overflow-hidden relative group hover:border-purple-400 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
            <CardContent className="p-3.5 sm:p-5 flex flex-col justify-between h-full space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
                  Leaves &amp; Offs
                </span>
                <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Briefcase className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div>
                <div className="flex items-baseline gap-1.5">
                  <p className="text-2xl sm:text-3xl font-extrabold text-purple-900 tracking-tight">
                    {summary.paidLeaves + summary.halfDays * 0.5}
                  </p>
                  <span className="text-[10px] sm:text-xs font-medium text-purple-700 truncate">Days Appvd</span>
                </div>
                <div className="flex items-center gap-1 mt-1.5 overflow-hidden">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-100 text-purple-800 truncate">
                    {summary.paidLeaves} Paid
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-pink-100 text-pink-800 truncate">
                    {summary.holidays} Hol
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span>Weekly: <strong className="text-slate-800">{summary.weeklyOffs}</strong></span>
                <span>Absent: <strong className="text-red-700">{summary.absentDays}</strong></span>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Field & Client Visits */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-teal-50/30 overflow-hidden relative group hover:border-teal-400 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
            <CardContent className="p-3.5 sm:p-5 flex flex-col justify-between h-full space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
                  Visits &amp; Travel
                </span>
                <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold text-teal-900 tracking-tight">
                  {summary.totalSiteVisits}
                  <span className="text-xs sm:text-lg font-medium text-slate-500 ml-1">Visits</span>
                </p>
                <p className="text-[10px] sm:text-xs text-teal-700 font-medium mt-0.5 truncate">
                  {summary.totalTravelDistanceKm} km ({summary.totalTravelDays}d)
                </p>
              </div>
              <div className="flex items-center justify-between text-[10px] sm:text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span>WFH: <strong className="text-slate-800">{summary.wfhDays}d</strong></span>
                <span>Exp: <strong className="text-slate-800">{formatCurrencyINR(summary.totalExpensesAmount)}</strong></span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Dynamic Responsive 12-Column Grid (Single mounted instance of widget & summary card) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column (col-span-12 xl:col-span-7): Action-First Today Widget + Interactive Trend Chart */}
        <div className="xl:col-span-7 space-y-6">
          <TodayAttendanceWidget
            todayIST={todayIST}
            todayRecord={todayRecord}
            geofenceConfig={profile.personal_policy?.geofence ?? null}
          />
          <AttendanceTrendChart
            resolvedDays={resolvedDays}
            monthLabel={summary.monthLabel}
          />
        </div>

        {/* Right Column (col-span-12 xl:col-span-5): Unified Monthly Quota + Recent Activities */}
        <div className="xl:col-span-5 space-y-6">
          {/* Monthly Summary & Quota Card */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
            <CardHeader className="pb-3 border-b border-slate-100 p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold text-[#172554]">
                    Monthly Summary &amp; Quota
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {summary.monthLabel} calculation metrics
                  </CardDescription>
                </div>
                <Link
                  href="/reports"
                  className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1"
                >
                  Full Report <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-gradient-to-br from-blue-50/80 to-indigo-50/40 border border-blue-200/70 p-3 sm:p-3.5">
                  <p className="text-[10px] sm:text-xs font-semibold text-[#172554] uppercase tracking-wider">Attendance %</p>
                  <p className="text-2xl sm:text-3xl font-black text-[#2563EB] mt-0.5 sm:mt-1">
                    {summary.attendancePercentage}%
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5">
                    Present units + paid leave
                  </p>
                </div>
                <div className="rounded-xl bg-gradient-to-br from-emerald-50/80 to-teal-50/40 border border-emerald-200/70 p-3 sm:p-3.5">
                  <p className="text-[10px] sm:text-xs font-semibold text-emerald-900 uppercase tracking-wider">Physical %</p>
                  <p className="text-2xl sm:text-3xl font-black text-emerald-700 mt-0.5 sm:mt-1">
                    {summary.physicalPresencePercentage}%
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5">
                    Office &amp; field presence
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-2.5 text-xs pt-1">
                {[
                  { label: "Scheduled", val: `${summary.totalScheduledWorkingDays}d`, color: "text-slate-900" },
                  { label: "Present", val: `${summary.presentDays}d`, color: "text-[#2563EB]" },
                  { label: "Half Days", val: `${summary.halfDays}d`, color: "text-amber-700" },
                  { label: "Paid Leave", val: `${summary.paidLeaves}d`, color: "text-purple-700" },
                  { label: "Holidays", val: `${summary.holidays}d`, color: "text-pink-700" },
                  { label: "Weekly Off", val: `${summary.weeklyOffs}d`, color: "text-slate-700" },
                  { label: "Absent", val: `${summary.absentDays}d`, color: summary.absentDays > 0 ? "text-red-700" : "text-slate-700" },
                  { label: "Travel KM", val: `${summary.totalTravelDistanceKm} km`, color: "text-teal-700" },
                  { label: "Overtime", val: `${summary.totalOvertimeHours}h`, color: "text-emerald-700" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-2 sm:p-2.5 flex flex-col justify-between"
                  >
                    <p className="text-slate-500 text-[10px] sm:text-[11px] font-medium truncate">{stat.label}</p>
                    <p className={`font-bold text-xs sm:text-sm mt-0.5 ${stat.color}`}>{stat.val}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recent Activities with enriched icon badges */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100 p-4 sm:p-5">
              <div>
                <CardTitle className="text-base font-bold text-[#172554]">
                  Recent Activities
                </CardTitle>
                <CardDescription className="text-xs">
                  Latest updates across attendance, leaves, and visits
                </CardDescription>
              </div>
              <Link
                href="/calendar"
                className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1"
              >
                <CalendarDays className="h-3.5 w-3.5" /> Full Calendar
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {recentActivities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 m-4 sm:m-5 p-6 sm:p-8 text-center text-xs text-slate-500">
                  No recent activity logged for {summary.monthLabel}. Use Check-In to log your first record.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentActivities.map((act) => (
                    <Link
                      key={act.id}
                      href={act.href}
                      className="flex items-center justify-between gap-3 p-3.5 sm:p-4 hover:bg-slate-50/70 active:bg-slate-100/60 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 shrink-0 text-slate-700 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                          {act.type === "Attendance" && <Clock className="h-4 w-4" />}
                          {act.type === "Leave" && <Palmtree className="h-4 w-4" />}
                          {act.type === "Site Visit" && <MapPin className="h-4 w-4" />}
                          {act.type === "Travel" && <Route className="h-4 w-4" />}
                          {act.type === "Expense" && <Receipt className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-bold text-slate-900 group-hover:text-[#2563EB] transition-colors truncate">
                            {act.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {act.type} · {formatISTDateLabel(act.date)}
                            {act.remarks ? ` — ${act.remarks}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0">{act.badge}</div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

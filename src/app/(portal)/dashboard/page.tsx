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

  return (
    <div className="space-y-7">
      {/* Aesthetic Greeting & Hero Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-gradient-to-r from-white via-blue-50/20 to-slate-50/50 p-6 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Good day, {profile.full_name}
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-[#2563EB] border border-blue-200/80">
              <Sparkles className="h-3 w-3 text-[#2563EB]" />
              {profile.account_type === "PERSONAL" ? "Personal Mode" : "Organization"}
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Active attendance period for{" "}
            <span className="font-semibold text-slate-800">{summary.monthLabel}</span>
            {profile.employee_id && (
              <> · ID: <span className="font-mono text-slate-700">{profile.employee_id}</span></>
            )}
          </p>
        </div>

        {/* Quick Action Navigation Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1 lg:pt-0">
          <Button size="sm" className="rounded-xl shadow-xs" asChild>
            <Link href="/attendance">
              <Plus className="h-4 w-4" /> Mark Attendance
            </Link>
          </Button>
          <Button size="sm" variant="outline" className="rounded-xl border-slate-200" asChild>
            <Link href="/leaves">
              <Briefcase className="h-4 w-4 text-purple-600" /> Record Leave
            </Link>
          </Button>
          <Button size="sm" variant="outline" className="rounded-xl border-slate-200" asChild>
            <Link href="/expenses">
              <Receipt className="h-4 w-4 text-emerald-600" /> Expenses
            </Link>
          </Button>
          <Button size="sm" variant="outline" className="rounded-xl border-slate-200" asChild>
            <Link href="/reports">
              <FileSpreadsheet className="h-4 w-4 text-blue-600" /> Report
            </Link>
          </Button>
        </div>
      </div>

      {/* Primary KPI Metrics: Clean, uncluttered 4-Card Showcase */}
      <section aria-label="Primary Monthly KPI Metrics">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Attendance Percentage */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-blue-50/30 overflow-hidden relative group hover:border-blue-300 transition-all">
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Attendance Health
                </span>
                <div className="h-8 w-8 rounded-xl bg-blue-100 text-[#2563EB] flex items-center justify-center">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div>
                <p className="text-3xl font-extrabold text-[#172554] tracking-tight">
                  {summary.attendancePercentage}%
                </p>
                <div className="w-full bg-slate-100 h-2 rounded-full mt-2.5 overflow-hidden">
                  <div
                    className="bg-[#2563EB] h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, summary.attendancePercentage)}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span>Present: <strong className="text-slate-800">{summary.presentDays}d</strong></span>
                <span>Scheduled: <strong className="text-slate-800">{summary.totalScheduledWorkingDays}d</strong></span>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Total Working Hours */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-emerald-50/30 overflow-hidden relative group hover:border-emerald-300 transition-all">
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Working Hours
                </span>
                <div className="h-8 w-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <div>
                <p className="text-3xl font-extrabold text-[#0F172A] tracking-tight">
                  {summary.totalWorkingHours}
                  <span className="text-lg font-medium text-slate-500 ml-1">hrs</span>
                </p>
                <p className="text-xs text-emerald-700 font-medium mt-1">
                  Overtime: +{summary.totalOvertimeHours}h logged
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span>Late: <strong className="text-amber-700">{summary.lateArrivalCount}</strong></span>
                <span>Early: <strong className="text-amber-700">{summary.earlyLeaveCount}</strong></span>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Leaves & Holidays */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-purple-50/30 overflow-hidden relative group hover:border-purple-300 transition-all">
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Leaves &amp; Holidays
                </span>
                <div className="h-8 w-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Briefcase className="h-4 w-4" />
                </div>
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <p className="text-3xl font-extrabold text-purple-900 tracking-tight">
                    {summary.paidLeaves + summary.halfDays * 0.5}
                  </p>
                  <span className="text-xs font-medium text-purple-700">Days Approved</span>
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-100 text-purple-800">
                    {summary.paidLeaves} Paid
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-100 text-amber-800">
                    {summary.halfDays} Half
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-pink-100 text-pink-800">
                    {summary.holidays} Hol
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span>Weekly Offs: <strong className="text-slate-800">{summary.weeklyOffs}</strong></span>
                <span>Absent: <strong className="text-red-700">{summary.absentDays}</strong></span>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Field & Client Visits */}
          <Card className="rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] bg-gradient-to-br from-white to-teal-50/30 overflow-hidden relative group hover:border-teal-300 transition-all">
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Site Visits &amp; Travel
                </span>
                <div className="h-8 w-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                  <MapPin className="h-4 w-4" />
                </div>
              </div>
              <div>
                <p className="text-3xl font-extrabold text-teal-900 tracking-tight">
                  {summary.totalSiteVisits}
                  <span className="text-lg font-medium text-slate-500 ml-1">Visits</span>
                </p>
                <p className="text-xs text-teal-700 font-medium mt-1">
                  Distance: {summary.totalTravelDistanceKm} km across {summary.totalTravelDays} days
                </p>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span>WFH: <strong className="text-slate-800">{summary.wfhDays}d</strong></span>
                <span>Expenses: <strong className="text-slate-800">{formatCurrencyINR(summary.totalExpensesAmount)}</strong></span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Today's Widget + Monthly Performance Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <TodayAttendanceWidget todayIST={todayIST} todayRecord={todayRecord} />
        </div>

        <Card className="xl:col-span-5 rounded-2xl border-slate-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <CardHeader className="pb-3 border-b border-slate-100">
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
          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-gradient-to-br from-blue-50/80 to-indigo-50/40 border border-blue-200/70 p-3.5">
                <p className="text-xs font-medium text-[#172554] uppercase tracking-wider">Attendance %</p>
                <p className="text-2xl font-black text-[#2563EB] mt-1">
                  {summary.attendancePercentage}%
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Present units + paid leave
                </p>
              </div>
              <div className="rounded-xl bg-gradient-to-br from-emerald-50/80 to-teal-50/40 border border-emerald-200/70 p-3.5">
                <p className="text-xs font-medium text-emerald-900 uppercase tracking-wider">Physical %</p>
                <p className="text-2xl font-black text-emerald-700 mt-1">
                  {summary.physicalPresencePercentage}%
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Office &amp; field presence
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs pt-1">
              {[
                { label: "Scheduled Days", val: summary.totalScheduledWorkingDays, color: "text-slate-900" },
                { label: "Present Days", val: summary.presentDays, color: "text-[#2563EB]" },
                { label: "Half Days", val: summary.halfDays, color: "text-amber-700" },
                { label: "Paid Leaves", val: summary.paidLeaves, color: "text-purple-700" },
                { label: "Holidays", val: summary.holidays, color: "text-pink-700" },
                { label: "Weekly Offs", val: summary.weeklyOffs, color: "text-slate-700" },
                { label: "Absent Days", val: summary.absentDays, color: summary.absentDays > 0 ? "text-red-700" : "text-slate-700" },
                { label: "Travel KM", val: `${summary.totalTravelDistanceKm} km`, color: "text-teal-700" },
                { label: "Overtime", val: `${summary.totalOvertimeHours}h`, color: "text-emerald-700" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200/70 bg-slate-50/60 px-3 py-2 flex flex-col justify-between"
                >
                  <p className="text-slate-500 text-[11px] font-medium">{stat.label}</p>
                  <p className={`font-bold text-sm mt-0.5 ${stat.color}`}>{stat.val}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chart with Color Identification for Paid Leave & Short Leave + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <AttendanceTrendChart
            resolvedDays={resolvedDays}
            monthLabel={summary.monthLabel}
          />
        </div>

        <Card className="lg:col-span-5 rounded-2xl border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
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
              <div className="rounded-xl border border-dashed border-slate-200 m-5 p-8 text-center text-xs text-slate-500">
                No recent activity logged for {summary.monthLabel}. Use Check-In to log your first record.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentActivities.map((act) => (
                  <Link
                    key={act.id}
                    href={act.href}
                    className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50/70 transition-colors group"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-slate-900 group-hover:text-[#2563EB] transition-colors truncate">
                        {act.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {act.type} · {formatISTDateLabel(act.date)}
                        {act.remarks ? ` — ${act.remarks}` : ""}
                      </p>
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
  );
}

import Link from "next/link";
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MapPin,
  Palmtree,
  Plus,
  Receipt,
  Route,
  TimerOff,
  UserCheck,
  UserX,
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

  const kpiCards = [
    {
      label: "Today's Attendance",
      value: todayRecord ? todayRecord.status.replaceAll("_", " ") : "Not Marked",
      icon: UserCheck,
      tone: "text-[#2563EB] bg-blue-50",
    },
    {
      label: "Total Present Days",
      value: String(summary.presentDays),
      icon: CheckCircle2,
      tone: "text-[#16A34A] bg-green-50",
    },
    {
      label: "Total Absent Days",
      value: String(summary.absentDays),
      icon: UserX,
      tone: "text-[#DC2626] bg-red-50",
    },
    {
      label: "Half Days",
      value: String(summary.halfDays),
      icon: Clock,
      tone: "text-[#F59E0B] bg-amber-50",
    },
    {
      label: "Holidays",
      value: String(summary.holidays),
      icon: Palmtree,
      tone: "text-sky-600 bg-sky-50",
    },
    {
      label: "Paid Leaves",
      value: String(summary.paidLeaves),
      icon: Briefcase,
      tone: "text-[#2563EB] bg-blue-50",
    },
    {
      label: "Unpaid Leaves",
      value: String(summary.unpaidLeaves),
      icon: Briefcase,
      tone: "text-purple-600 bg-purple-50",
    },
    {
      label: "Late Arrivals",
      value: String(summary.lateArrivalCount),
      icon: AlertTriangle,
      tone: "text-[#F59E0B] bg-amber-50",
    },
    {
      label: "Early Departures",
      value: String(summary.earlyLeaveCount),
      icon: TimerOff,
      tone: "text-orange-600 bg-orange-50",
    },
    {
      label: "Total Working Hours",
      value: `${summary.totalWorkingHours}h`,
      icon: CalendarCheck2,
      tone: "text-[#172554] bg-slate-100",
    },
    {
      label: "Total Travel Days",
      value: String(summary.totalTravelDays),
      icon: Route,
      tone: "text-indigo-600 bg-indigo-50",
    },
    {
      label: "Total Site Visits",
      value: String(summary.totalSiteVisits),
      icon: MapPin,
      tone: "text-teal-600 bg-teal-50",
    },
  ];

  // Build unified Recent Activities list
  const recentActivities = [
    ...records.slice(0, 3).map((r) => ({
      id: `att-${r.id}`,
      type: "Attendance",
      title: `Attendance: ${r.status.replaceAll("_", " ")}`,
      date: r.attendance_date,
      href: "/attendance",
      badge: <AttendanceStatusBadge status={r.status} />,
    })),
    ...leaves.slice(0, 2).map((l) => ({
      id: `leave-${l.id}`,
      type: "Leave",
      title: `${l.leave_type} Leave (${l.total_days}d)`,
      date: l.from_date,
      href: "/leaves",
      badge: <ApprovalStatusBadge status={l.status} />,
    })),
    ...siteVisits.slice(0, 2).map((sv) => ({
      id: `sv-${sv.id}`,
      type: "Site Visit",
      title: `${sv.company_name} — ${sv.site_location}`,
      date: sv.visit_date,
      href: "/site-visits",
      badge: (
        <span className="text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
          {sv.visit_status}
        </span>
      ),
    })),
    ...travelRecords.slice(0, 2).map((tr) => ({
      id: `tr-${tr.id}`,
      type: "Travel",
      title: `${tr.starting_location} → ${tr.destination} (${tr.distance_km} km)`,
      date: tr.travel_date,
      href: "/travel",
      badge: (
        <span className="text-xs font-medium text-[#2563EB] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
          {tr.travel_mode.replaceAll("_", " ")}
        </span>
      ),
    })),
    ...expenses.slice(0, 2).map((ex) => ({
      id: `ex-${ex.id}`,
      type: "Expense",
      title: `${ex.category} · ${formatCurrencyINR(ex.amount)}`,
      date: ex.expense_date,
      href: "/expenses",
      badge: <ApprovalStatusBadge status={ex.approval_status} />,
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Page Greeting & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172554] tracking-tight">
            Welcome, {profile.full_name}
          </h1>
          <p className="text-sm text-slate-600">
            Monthly overview for <span className="font-semibold">{summary.monthLabel}</span>{" "}
            {profile.account_type === "PERSONAL" ? (
              <>· <span className="font-medium text-teal-700">Personal Workspace</span></>
            ) : (
              <>
                · Employee ID:{" "}
                <span className="font-mono font-medium">
                  {profile.employee_id || "Pending"}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" asChild>
            <Link href="/attendance">
              <Plus className="h-4 w-4" /> Mark Attendance
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/leaves">
              <Briefcase className="h-4 w-4" /> Add Leave
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/holidays">
              <Palmtree className="h-4 w-4" /> Mark Holiday
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/site-visits">
              <MapPin className="h-4 w-4" /> Add Site Visit
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/travel">
              <Route className="h-4 w-4" /> Add Travel
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/expenses">
              <Receipt className="h-4 w-4" /> Add Expense
            </Link>
          </Button>
          <Button size="sm" variant="navy" asChild>
            <Link href="/reports">
              <FileSpreadsheet className="h-4 w-4" /> Monthly Report
            </Link>
          </Button>
        </div>
      </div>

      {/* Today's Widget + Monthly Attendance Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <TodayAttendanceWidget todayIST={todayIST} todayRecord={todayRecord} />
        </div>

        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle className="text-[#172554]">Monthly Attendance Overview</CardTitle>
            <CardDescription>{summary.monthLabel} calculation summary</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4">
                <p className="text-xs font-medium text-[#172554]">Attendance %</p>
                <p className="text-2xl font-bold text-[#2563EB] mt-1">
                  {summary.attendancePercentage}%
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Includes approved paid leave
                </p>
              </div>
              <div className="rounded-xl bg-green-50/70 border border-green-200 p-4">
                <p className="text-xs font-medium text-green-900">Physical Presence %</p>
                <p className="text-2xl font-bold text-[#16A34A] mt-1">
                  {summary.physicalPresencePercentage}%
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Present units / scheduled days
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {[
                { label: "Scheduled Days", val: summary.totalScheduledWorkingDays },
                { label: "Present Days", val: summary.presentDays },
                { label: "Half Days", val: summary.halfDays },
                { label: "Leave Days", val: summary.paidLeaves + summary.unpaidLeaves },
                { label: "Holidays", val: summary.holidays },
                { label: "Weekly Offs", val: summary.weeklyOffs },
                { label: "Absent Days", val: summary.absentDays },
                { label: "Travel KM", val: `${summary.totalTravelDistanceKm} km` },
                { label: "Overtime", val: `${summary.totalOvertimeHours}h` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2"
                >
                  <p className="text-slate-600">{stat.label}</p>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">{stat.val}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 12 Dashboard KPI Cards */}
      <section aria-label="Monthly KPI Metrics">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
          {kpiCards.map((card) => (
            <Card key={card.label} className="border-slate-200/90">
              <CardContent className="p-4 flex flex-col justify-between h-full gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 leading-tight">
                    {card.label}
                  </span>
                  <div className={`p-1.5 rounded-lg shrink-0 ${card.tone}`}>
                    <card.icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-lg sm:text-xl font-bold text-slate-900 capitalize truncate">
                  {card.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Chart + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <AttendanceTrendChart
            resolvedDays={resolvedDays}
            monthLabel={summary.monthLabel}
          />
        </div>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold text-[#172554]">
                Recent Activities
              </CardTitle>
              <CardDescription>Latest logs across all portal modules</CardDescription>
            </div>
            <Link
              href="/calendar"
              className="text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1"
            >
              <CalendarDays className="h-3.5 w-3.5" /> Calendar
            </Link>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                No activity recorded for {summary.monthLabel} yet. Use Check In or Quick
                Actions to log your first entry.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentActivities.map((act) => (
                  <Link
                    key={act.id}
                    href={act.href}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {act.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {act.type} · {formatISTDateLabel(act.date)}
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

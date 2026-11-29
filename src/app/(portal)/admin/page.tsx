import Link from "next/link";
import {
  CheckCheck,
  CreditCard,
  FileSpreadsheet,
  MapPin,
  Shield,
  SlidersHorizontal,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAdminContext } from "@/lib/security/rbac";
import { formatIST, getTodayISTDate } from "@/lib/calculations/ist-time";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { AuditLog } from "@/types/portal";

export default async function AdminOverviewPage() {
  await requireAdminContext();
  const supabase = await createClient();
  const todayIST = getTodayISTDate();

  const [
    { data: profiles },
    { data: todayAttendance },
    { data: todayApprovedLeaves },
    { data: todaySiteVisits },
    { count: pendingLeavesCount },
    { count: pendingExpensesCount },
    { data: recentAudits },
  ] = await Promise.all([
    supabase.from("profiles").select("id, is_active"),
    supabase
      .from("attendance_records")
      .select("user_id, status")
      .eq("attendance_date", todayIST),
    supabase
      .from("leave_applications")
      .select("user_id")
      .eq("status", "APPROVED")
      .lte("from_date", todayIST)
      .gte("to_date", todayIST),
    supabase
      .from("site_visits")
      .select("user_id")
      .eq("visit_date", todayIST),
    supabase
      .from("leave_applications")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING"),
    supabase
      .from("expense_records")
      .select("id", { count: "exact", head: true })
      .eq("approval_status", "PENDING"),
    supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const totalUsers = profiles?.length ?? 0;
  const activeUsers = (profiles ?? []).filter((p) => p.is_active).length;

  const presentToday = (todayAttendance ?? []).filter((a) =>
    ["PRESENT", "HALF_DAY", "WORK_FROM_HOME", "SITE_VISIT"].includes(a.status)
  ).length;

  const absentToday = (todayAttendance ?? []).filter(
    (a) => a.status === "ABSENT"
  ).length;

  const onLeaveToday = new Set(
    (todayApprovedLeaves ?? []).map((l) => l.user_id)
  ).size;

  const onSiteVisitsToday = new Set(
    (todaySiteVisits ?? []).map((s) => s.user_id)
  ).size;

  const cards = [
    { label: "Total Registered Users", val: totalUsers, icon: Users, color: "text-[#172554] bg-slate-100" },
    { label: "Active Users", val: activeUsers, icon: UserCheck, color: "text-[#16A34A] bg-green-50" },
    { label: "Today's Present", val: presentToday, icon: UserCheck, color: "text-[#2563EB] bg-blue-50" },
    { label: "Today's Absent", val: absentToday, icon: UserX, color: "text-[#DC2626] bg-red-50" },
    { label: "Employees on Leave", val: onLeaveToday, icon: CheckCheck, color: "text-purple-600 bg-purple-50" },
    { label: "Employees on Site Visits", val: onSiteVisitsToday, icon: MapPin, color: "text-teal-600 bg-teal-50" },
    { label: "Pending Leave Requests", val: pendingLeavesCount ?? 0, icon: CheckCheck, color: "text-[#F59E0B] bg-amber-50" },
    { label: "Pending Expense Claims", val: pendingExpensesCount ?? 0, icon: CreditCard, color: "text-orange-600 bg-orange-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554] flex items-center gap-2">
            <Shield className="h-6 w-6 text-[#2563EB]" /> Administrator Overview
          </h1>
          <p className="text-sm text-slate-600">
            Organization-wide workforce snapshot for {todayIST} (IST).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/employees">
              <Users className="h-4 w-4" /> Employees
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/settings">
              <SlidersHorizontal className="h-4 w-4" /> Policies
            </Link>
          </Button>
          <Button variant="navy" size="sm" asChild>
            <Link href="/reports">
              <FileSpreadsheet className="h-4 w-4" /> Reports
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">{c.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{c.val}</p>
              </div>
              <div className={`p-2.5 rounded-xl ${c.color}`}>
                <c.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="hover:border-[#2563EB] transition-colors">
          <CardHeader>
            <CardTitle className="text-base">Attendance Administration</CardTitle>
            <CardDescription>
              Review daily logs, missing entries, late arrivals, and corrections.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" variant="outline" asChild>
              <Link href="/admin/attendance">Open Attendance Admin</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="hover:border-[#2563EB] transition-colors">
          <CardHeader>
            <CardTitle className="text-base">Leave Approvals</CardTitle>
            <CardDescription>
              {pendingLeavesCount ?? 0} pending leave applications awaiting review.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" variant="outline" asChild>
              <Link href="/admin/leaves">Review Leave Requests</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="hover:border-[#2563EB] transition-colors">
          <CardHeader>
            <CardTitle className="text-base">Expense Approvals</CardTitle>
            <CardDescription>
              {pendingExpensesCount ?? 0} pending travel expense claims awaiting review.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" variant="outline" asChild>
              <Link href="/admin/expenses">Review Expense Claims</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base text-[#172554]">Recent Audit Trail</CardTitle>
          <CardDescription>
            Immutable security and administrative event history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!recentAudits || recentAudits.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">
              No audit logs recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {(recentAudits as AuditLog[]).map((log) => (
                <div
                  key={log.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{log.action}</span>{" "}
                    <span className="text-slate-500">on {log.entity_type}</span>
                  </div>
                  <span className="text-slate-600 font-mono">
                    {formatIST(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

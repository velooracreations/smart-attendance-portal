"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileDown,
  FileSpreadsheet,
  Printer,
  Calculator,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AttendanceRecord,
  ExpenseRecord,
  LeaveApplication,
  MonthlyCalculationSummary,
  OrganizationSettings,
  Profile,
  SiteVisit,
  TravelRecord,
} from "@/types/portal";
import type { DailyResolvedDay } from "@/lib/calculations/monthly-engine";
import { generateMonthlyPDFReport } from "@/lib/exports/pdf-report";
import {
  downloadConsolidatedExcelReport,
  downloadMonthlyExcelReport,
} from "@/lib/exports/excel-report";
import { formatCurrencyINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ReportsClientProps {
  orgSettings: OrganizationSettings;
  employee: Profile;
  allEmployees?: Profile[];
  selectedUserId: string;
  year: number;
  month: number;
  summary: MonthlyCalculationSummary;
  resolvedDays: DailyResolvedDay[];
  records: AttendanceRecord[];
  leaves: LeaveApplication[];
  siteVisits: SiteVisit[];
  travels: TravelRecord[];
  expenses: ExpenseRecord[];
}

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

export function ReportsClient({
  orgSettings,
  employee,
  allEmployees,
  selectedUserId,
  year,
  month,
  summary,
  resolvedDays,
  records,
  leaves,
  siteVisits,
  travels,
  expenses,
}: ReportsClientProps) {
  const router = useRouter();
  const [exporting, setExporting] = useState<"pdf" | "excel" | "consolidated" | null>(
    null
  );

  const updateFilter = (nextYear: number, nextMonth: number, nextUser: string) => {
    const params = new URLSearchParams({
      year: String(nextYear),
      month: String(nextMonth),
    });
    if (allEmployees && nextUser) params.set("userId", nextUser);
    router.push(`/reports?${params.toString()}`);
  };

  const handleDownloadPDF = () => {
    setExporting("pdf");
    try {
      generateMonthlyPDFReport({
        orgSettings,
        employee,
        summary,
        resolvedDays,
        leaves,
        siteVisits,
        travels,
        expenses,
      });
      toast.success("PDF report downloaded.");
    } catch {
      toast.error("Failed to generate PDF report.");
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadExcel = async () => {
    setExporting("excel");
    try {
      await downloadMonthlyExcelReport({
        employee,
        summary,
        records,
        leaves,
        siteVisits,
        travels,
        expenses,
      });
      toast.success("6-sheet Excel report downloaded.");
    } catch {
      toast.error("Failed to generate Excel workbook.");
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadConsolidated = async () => {
    setExporting("consolidated");
    try {
      const resp = await fetch(
        `/api/admin/consolidated-report?year=${year}&month=${month}`
      );
      if (!resp.ok) throw new Error("Failed");
      const data = await resp.json();
      await downloadConsolidatedExcelReport({
        year,
        month,
        rows: data.employees ?? [],
      });
      toast.success("Consolidated monthly Excel downloaded.");
    } catch {
      toast.error("Failed to generate consolidated report.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">
            Monthly Attendance & Travel Reports
          </h1>
          <p className="text-sm text-slate-600">
            Transparent calculation breakdown with PDF, 6-sheet Excel, and Print support.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" /> Print Report
          </Button>
          <Button
            variant="outline"
            onClick={handleDownloadPDF}
            disabled={exporting !== null}
          >
            <FileDown className="h-4 w-4 text-[#DC2626]" />
            {exporting === "pdf" ? "Generating PDF..." : "Download PDF"}
          </Button>
          <Button
            variant="navy"
            onClick={handleDownloadExcel}
            disabled={exporting !== null}
          >
            <FileSpreadsheet className="h-4 w-4" />
            {exporting === "excel" ? "Building Excel..." : "Download Excel (6 Sheets)"}
          </Button>
          {allEmployees && allEmployees.length > 0 && (
            <Button
              variant="default"
              onClick={handleDownloadConsolidated}
              disabled={exporting !== null}
            >
              <FileSpreadsheet className="h-4 w-4" />
              {exporting === "consolidated"
                ? "Building Consolidated..."
                : "Consolidated Excel"}
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="no-print">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label htmlFor="reportMonth" className="text-xs text-slate-600">
              Month
            </Label>
            <Select
              value={String(month)}
              onValueChange={(v) => updateFilter(year, Number(v), selectedUserId)}
            >
              <SelectTrigger id="reportMonth" aria-label="Month">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m) => (
                  <SelectItem key={m.value} value={String(m.value)}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="reportYear" className="text-xs text-slate-600">
              Year
            </Label>
            <Select
              value={String(year)}
              onValueChange={(v) => updateFilter(Number(v), month, selectedUserId)}
            >
              <SelectTrigger id="reportYear" aria-label="Year">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[year - 1, year, year + 1].map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {allEmployees && allEmployees.length > 0 && (
            <div className="space-y-1">
              <Label htmlFor="reportEmployee" className="text-xs text-slate-600">
                Employee (Admin View)
              </Label>
              <Select
                value={selectedUserId}
                onValueChange={(v) => updateFilter(year, month, v)}
              >
                <SelectTrigger id="reportEmployee" aria-label="Employee">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allEmployees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.employee_id || "EMP"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Report Header & KPI Grid */}
      <Card>
        <CardHeader className="border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-[#172554]">
                {employee.full_name} ({employee.employee_id || "EMP"})
              </CardTitle>
              <CardDescription>
                {orgSettings.organization_name} · {summary.monthLabel} ·{" "}
                {employee.department || "General"}
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs text-slate-500">Attendance %</p>
                <p className="text-xl font-bold text-[#2563EB]">
                  {summary.attendancePercentage}%
                </p>
              </div>
              <div className="text-right pl-3 border-l border-slate-200">
                <p className="text-xs text-slate-500">Physical Presence %</p>
                <p className="text-xl font-bold text-[#16A34A]">
                  {summary.physicalPresencePercentage}%
                </p>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {[
              { label: "Calendar Days", val: summary.totalCalendarDays },
              { label: "Scheduled Days", val: summary.totalScheduledWorkingDays },
              { label: "Present Days", val: summary.presentDays },
              { label: "Half Days", val: summary.halfDays },
              { label: "Paid Leaves", val: summary.paidLeaves },
              { label: "Unpaid Leaves", val: summary.unpaidLeaves },
              { label: "Holidays", val: summary.holidays },
              { label: "Weekly Offs", val: summary.weeklyOffs },
              { label: "Absent Days", val: summary.absentDays },
              { label: "Late / Early", val: `${summary.lateArrivalCount} / ${summary.earlyLeaveCount}` },
              { label: "Working Hours", val: `${summary.totalWorkingHours}h` },
              { label: "Travel Distance", val: `${summary.totalTravelDistanceKm} km` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200/80 bg-slate-50 p-3"
              >
                <p className="text-[11px] text-slate-600">{item.label}</p>
                <p className="text-base font-bold text-slate-900 mt-0.5">{item.val}</p>
              </div>
            ))}
          </div>

          {/* Transparent Formula Breakdown */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-2">
            <p className="text-xs font-bold text-[#172554] flex items-center gap-1.5">
              <Calculator className="h-4 w-4 text-[#2563EB]" />
              Transparent Monthly Calculation Breakdown
            </p>
            <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-700">
              <div>
                <p className="font-semibold">Attendance Percentage Formula:</p>
                <p className="font-mono text-[11px] mt-0.5">
                  ({summary.presentUnits} Present Units + {summary.paidLeaveUnits} Paid Leave Units) /{" "}
                  {summary.totalScheduledWorkingDays} Scheduled Days × 100 ={" "}
                  <strong>{summary.attendancePercentage}%</strong>
                </p>
              </div>
              <div>
                <p className="font-semibold">Physical Presence Formula:</p>
                <p className="font-mono text-[11px] mt-0.5">
                  {summary.presentUnits} Present Units / {summary.totalScheduledWorkingDays}{" "}
                  Scheduled Days × 100 ={" "}
                  <strong>{summary.physicalPresencePercentage}%</strong>
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Unit Weights: Present = {summary.formulaBreakdown.presentUnitWeight}, Half Day ={" "}
              {summary.formulaBreakdown.halfDayUnitWeight}, Approved Paid Leave ={" "}
              {summary.formulaBreakdown.paidLeaveUnitWeight}. Pending leaves, holidays, and
              weekly offs are never double-counted. Total Site Visits: {summary.totalSiteVisits} ·
              Total Expenses: {formatCurrencyINR(summary.totalExpensesAmount)} (Approved:{" "}
              {formatCurrencyINR(summary.approvedExpensesAmount)}).
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

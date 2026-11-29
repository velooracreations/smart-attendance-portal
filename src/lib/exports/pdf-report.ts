import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type {
  ExpenseRecord,
  LeaveApplication,
  MonthlyCalculationSummary,
  OrganizationSettings,
  Profile,
  SiteVisit,
  TravelRecord,
} from "@/types/portal";
import type { DailyResolvedDay } from "@/lib/calculations/monthly-engine";
import { formatISTTime } from "@/lib/calculations/ist-time";
import { formatMinutesToHours } from "@/lib/utils";

export function generateMonthlyPDFReport(params: {
  orgSettings: OrganizationSettings;
  employee: Profile;
  summary: MonthlyCalculationSummary;
  resolvedDays: DailyResolvedDay[];
  leaves: LeaveApplication[];
  siteVisits: SiteVisit[];
  travels: TravelRecord[];
  expenses: ExpenseRecord[];
}) {
  const {
    orgSettings,
    employee,
    summary,
    resolvedDays,
    siteVisits,
    travels,
    expenses,
  } = params;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Header Banner
  doc.setFillColor(23, 37, 84); // #172554 Deep Navy
  doc.rect(0, 0, 210, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont("helvetica", "bold");
  doc.text(orgSettings.organization_name, 14, 12);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Monthly Attendance & Travel Report — ${summary.monthLabel} (IST)`,
    14,
    20
  );

  // Employee Details
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Employee Details", 14, 37);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Name: ${employee.full_name}`, 14, 43);
  doc.text(`Employee ID: ${employee.employee_id || "—"}`, 14, 48);
  doc.text(`Email: ${employee.email}`, 110, 43);
  doc.text(`Department: ${employee.department || "General"}`, 110, 48);

  // Summary Statistics Table
  autoTable(doc, {
    startY: 54,
    head: [["Metric", "Value", "Metric", "Value"]],
    body: [
      [
        "Calendar Days",
        String(summary.totalCalendarDays),
        "Scheduled Working Days",
        String(summary.totalScheduledWorkingDays),
      ],
      [
        "Present Days",
        String(summary.presentDays),
        "Half Days",
        String(summary.halfDays),
      ],
      [
        "Approved Paid Leaves",
        String(summary.paidLeaves),
        "Unpaid Leaves",
        String(summary.unpaidLeaves),
      ],
      [
        "Holidays",
        String(summary.holidays),
        "Weekly Offs",
        String(summary.weeklyOffs),
      ],
      [
        "Absent Days",
        String(summary.absentDays),
        "Late / Early Count",
        `${summary.lateArrivalCount} / ${summary.earlyLeaveCount}`,
      ],
      [
        "Total Working Hours",
        `${summary.totalWorkingHours} hrs`,
        "Overtime Hours",
        `${summary.totalOvertimeHours} hrs`,
      ],
      [
        "Attendance %",
        `${summary.attendancePercentage}%`,
        "Physical Presence %",
        `${summary.physicalPresencePercentage}%`,
      ],
      [
        "Site Visits / Travel Days",
        `${summary.totalSiteVisits} / ${summary.totalTravelDays}`,
        "Total Travel Distance",
        `${summary.totalTravelDistanceKm} km`,
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  // Daily Calendar / Attendance Breakdown
  const afterSummaryY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 120;

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Daily Attendance Calendar & Timings (IST)", 14, afterSummaryY + 8);

  autoTable(doc, {
    startY: afterSummaryY + 12,
    head: [["Date", "Day", "Status", "Check-In", "Check-Out", "Hours", "Notes"]],
    body: resolvedDays.map((d) => [
      d.date,
      d.dayName,
      d.effectiveStatus.replaceAll("_", " "),
      formatISTTime(d.record?.check_in_at),
      formatISTTime(d.record?.check_out_at),
      d.record ? formatMinutesToHours(d.record.total_working_minutes) : "—",
      d.holiday?.holiday_name ||
        d.approvedLeave?.leave_type ||
        d.record?.remarks ||
        "—",
    ]),
    theme: "striped",
    headStyles: { fillColor: [23, 37, 84], textColor: 255, fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2 },
  });

  // Travel & Expense Summary on new page if needed
  if (travels.length > 0 || siteVisits.length > 0 || expenses.length > 0) {
    doc.addPage();
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(23, 37, 84);
    doc.text(`Travel, Site Visits & Expenses — ${summary.monthLabel}`, 14, 16);

    if (travels.length > 0) {
      autoTable(doc, {
        startY: 22,
        head: [["Date", "Origin", "Destination", "Mode", "Distance (KM)", "Purpose"]],
        body: travels.map((t) => [
          t.travel_date,
          t.starting_location,
          t.destination,
          t.travel_mode.replaceAll("_", " "),
          String(t.distance_km),
          t.travel_purpose,
        ]),
        theme: "grid",
        headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 8 },
        styles: { fontSize: 8 },
      });
    }

    if (expenses.length > 0) {
      const nextY =
        (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
          ?.finalY ?? 22;
      autoTable(doc, {
        startY: nextY + 10,
        head: [["Date", "Category", "Amount (INR)", "Method", "Status", "Description"]],
        body: expenses.map((e) => [
          e.expense_date,
          e.category,
          String(e.amount),
          e.payment_method,
          e.approval_status,
          e.description,
        ]),
        theme: "grid",
        headStyles: { fillColor: [23, 37, 84], textColor: 255, fontSize: 8 },
        styles: { fontSize: 8 },
      });
    }
  }

  const safeName = `${employee.employee_id || "EMP"}_${summary.year}_${String(
    summary.month
  ).padStart(2, "0")}_Report.pdf`;
  doc.save(safeName);
}

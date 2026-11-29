import ExcelJS from "exceljs";
import type {
  AttendanceRecord,
  ExpenseRecord,
  LeaveApplication,
  MonthlyCalculationSummary,
  Profile,
  SiteVisit,
  TravelRecord,
} from "@/types/portal";
import { formatISTTime, getISTDayName } from "@/lib/calculations/ist-time";
import { formatMinutesToHours } from "@/lib/utils";

/**
 * Exports a 6-sheet Excel workbook matching Section 13 specifications:
 * Sheet 1: Monthly Attendance
 * Sheet 2: Daily Attendance
 * Sheet 3: Leave History
 * Sheet 4: Site Visits
 * Sheet 5: Travel History
 * Sheet 6: Expenses
 */
export async function downloadMonthlyExcelReport(params: {
  employee: Profile;
  summary: MonthlyCalculationSummary;
  records: AttendanceRecord[];
  leaves: LeaveApplication[];
  siteVisits: SiteVisit[];
  travels: TravelRecord[];
  expenses: ExpenseRecord[];
}) {
  const { employee, summary, records, leaves, siteVisits, travels, expenses } =
    params;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Smart Attendance & Travel Management Portal";
  workbook.created = new Date();

  const styleHeader = (sheet: ExcelJS.Worksheet) => {
    const header = sheet.getRow(1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF172554" },
    };
  };

  // Sheet 1: Monthly Attendance
  const s1 = workbook.addWorksheet("Monthly Attendance");
  s1.columns = [
    { header: "Metric", key: "metric", width: 32 },
    { header: "Value", key: "value", width: 28 },
  ];
  s1.addRows([
    { metric: "Employee Name", value: employee.full_name },
    { metric: "Employee ID", value: employee.employee_id || "—" },
    { metric: "Reporting Month", value: summary.monthLabel },
    { metric: "Total Calendar Days", value: summary.totalCalendarDays },
    { metric: "Total Scheduled Working Days", value: summary.totalScheduledWorkingDays },
    { metric: "Present Days", value: summary.presentDays },
    { metric: "Half Days", value: summary.halfDays },
    { metric: "Approved Paid Leaves", value: summary.paidLeaves },
    { metric: "Unpaid Leaves", value: summary.unpaidLeaves },
    { metric: "Holidays", value: summary.holidays },
    { metric: "Weekly Offs", value: summary.weeklyOffs },
    { metric: "Absent Days", value: summary.absentDays },
    { metric: "Late Arrival Count", value: summary.lateArrivalCount },
    { metric: "Early Leave Count", value: summary.earlyLeaveCount },
    { metric: "Total Working Hours", value: summary.totalWorkingHours },
    { metric: "Total Overtime Hours", value: summary.totalOvertimeHours },
    { metric: "Attendance Percentage (%)", value: summary.attendancePercentage },
    { metric: "Physical Presence (%)", value: summary.physicalPresencePercentage },
    { metric: "Total Site Visits", value: summary.totalSiteVisits },
    { metric: "Total Travel Days", value: summary.totalTravelDays },
    { metric: "Total Travel Distance (KM)", value: summary.totalTravelDistanceKm },
    { metric: "Total Expenses (INR)", value: summary.totalExpensesAmount },
    { metric: "Approved Expenses (INR)", value: summary.approvedExpensesAmount },
  ]);
  styleHeader(s1);

  // Sheet 2: Daily Attendance
  const s2 = workbook.addWorksheet("Daily Attendance");
  s2.columns = [
    { header: "Date", key: "date", width: 14 },
    { header: "Day", key: "day", width: 12 },
    { header: "Status", key: "status", width: 18 },
    { header: "Check-In (IST)", key: "in", width: 15 },
    { header: "Check-Out (IST)", key: "out", width: 15 },
    { header: "Working Hours", key: "hours", width: 15 },
    { header: "Late (mins)", key: "late", width: 12 },
    { header: "Early Leave (mins)", key: "early", width: 16 },
    { header: "Entry Type", key: "entry", width: 14 },
    { header: "Location", key: "loc", width: 22 },
    { header: "Remarks", key: "remarks", width: 30 },
  ];
  s2.addRows(
    records.map((r) => ({
      date: r.attendance_date,
      day: getISTDayName(r.attendance_date),
      status: r.status,
      in: formatISTTime(r.check_in_at),
      out: formatISTTime(r.check_out_at),
      hours: formatMinutesToHours(r.total_working_minutes),
      late: r.late_arrival_minutes,
      early: r.early_departure_minutes,
      entry: r.entry_type,
      loc: r.location_text || "—",
      remarks: r.remarks || "—",
    }))
  );
  styleHeader(s2);

  // Sheet 3: Leave History
  const s3 = workbook.addWorksheet("Leave History");
  s3.columns = [
    { header: "Leave Type", key: "type", width: 16 },
    { header: "From Date", key: "from", width: 14 },
    { header: "To Date", key: "to", width: 14 },
    { header: "Duration", key: "dur", width: 14 },
    { header: "Total Days", key: "days", width: 12 },
    { header: "Status", key: "status", width: 14 },
    { header: "Reason", key: "reason", width: 35 },
  ];
  s3.addRows(
    leaves.map((l) => ({
      type: l.leave_type,
      from: l.from_date,
      to: l.to_date,
      dur: l.duration_type,
      days: l.total_days,
      status: l.status,
      reason: l.reason,
    }))
  );
  styleHeader(s3);

  // Sheet 4: Site Visits
  const s4 = workbook.addWorksheet("Site Visits");
  s4.columns = [
    { header: "Visit Date", key: "date", width: 14 },
    { header: "Client Name", key: "client", width: 20 },
    { header: "Company Name", key: "company", width: 22 },
    { header: "Site Location", key: "loc", width: 22 },
    { header: "Address", key: "addr", width: 32 },
    { header: "Purpose", key: "purpose", width: 28 },
    { header: "Status", key: "status", width: 14 },
    { header: "Duration", key: "dur", width: 14 },
  ];
  s4.addRows(
    siteVisits.map((sv) => ({
      date: sv.visit_date,
      client: sv.client_name,
      company: sv.company_name,
      loc: sv.site_location,
      addr: sv.address,
      purpose: sv.visit_purpose,
      status: sv.visit_status,
      dur: formatMinutesToHours(sv.visit_duration_minutes),
    }))
  );
  styleHeader(s4);

  // Sheet 5: Travel History
  const s5 = workbook.addWorksheet("Travel History");
  s5.columns = [
    { header: "Travel Date", key: "date", width: 14 },
    { header: "Starting Location", key: "start", width: 24 },
    { header: "Destination", key: "dest", width: 24 },
    { header: "Travel Mode", key: "mode", width: 18 },
    { header: "Distance (KM)", key: "dist", width: 14 },
    { header: "Client / Company", key: "client", width: 22 },
    { header: "Purpose", key: "purpose", width: 28 },
  ];
  s5.addRows(
    travels.map((t) => ({
      date: t.travel_date,
      start: t.starting_location,
      dest: t.destination,
      mode: t.travel_mode,
      dist: Number(t.distance_km),
      client: t.client_company_name || "—",
      purpose: t.travel_purpose,
    }))
  );
  styleHeader(s5);

  // Sheet 6: Expenses
  const s6 = workbook.addWorksheet("Expenses");
  s6.columns = [
    { header: "Expense Date", key: "date", width: 14 },
    { header: "Category", key: "cat", width: 18 },
    { header: "Amount (INR)", key: "amt", width: 15 },
    { header: "Payment Method", key: "method", width: 18 },
    { header: "Approval Status", key: "status", width: 16 },
    { header: "Description", key: "desc", width: 35 },
  ];
  s6.addRows(
    expenses.map((e) => ({
      date: e.expense_date,
      cat: e.category,
      amt: Number(e.amount),
      method: e.payment_method,
      status: e.approval_status,
      desc: e.description,
    }))
  );
  styleHeader(s6);

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${employee.employee_id || "EMP"}_${summary.year}_${String(
    summary.month
  ).padStart(2, "0")}_Report.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadConsolidatedExcelReport(params: {
  year: number;
  month: number;
  rows: Array<{
    employeeId: string;
    fullName: string;
    email: string;
    department: string;
    summary: MonthlyCalculationSummary;
  }>;
}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Smart Attendance & Travel Management Portal";
  const sheet = workbook.addWorksheet("Consolidated Monthly Report");

  sheet.columns = [
    { header: "Employee ID", key: "empId", width: 15 },
    { header: "Employee Name", key: "name", width: 24 },
    { header: "Department", key: "dept", width: 18 },
    { header: "Scheduled Days", key: "sched", width: 15 },
    { header: "Present Days", key: "present", width: 14 },
    { header: "Half Days", key: "half", width: 12 },
    { header: "Paid Leaves", key: "pl", width: 13 },
    { header: "Unpaid Leaves", key: "ul", width: 14 },
    { header: "Absent Days", key: "absent", width: 13 },
    { header: "Working Hours", key: "hours", width: 15 },
    { header: "Attendance %", key: "attPct", width: 14 },
    { header: "Physical %", key: "physPct", width: 13 },
    { header: "Site Visits", key: "visits", width: 12 },
    { header: "Travel KM", key: "km", width: 13 },
    { header: "Approved Expenses (INR)", key: "exp", width: 22 },
  ];

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF172554" },
  };

  sheet.addRows(
    params.rows.map((r) => ({
      empId: r.employeeId,
      name: r.fullName,
      dept: r.department,
      sched: r.summary.totalScheduledWorkingDays,
      present: r.summary.presentDays,
      half: r.summary.halfDays,
      pl: r.summary.paidLeaves,
      ul: r.summary.unpaidLeaves,
      absent: r.summary.absentDays,
      hours: r.summary.totalWorkingHours,
      attPct: r.summary.attendancePercentage,
      physPct: r.summary.physicalPresencePercentage,
      visits: r.summary.totalSiteVisits,
      km: r.summary.totalTravelDistanceKm,
      exp: r.summary.approvedExpensesAmount,
    }))
  );

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Consolidated_${params.year}_${String(params.month).padStart(
    2,
    "0"
  )}_Report.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

import { Badge } from "@/components/ui/badge";
import type { ApprovalStatus, AttendanceStatus } from "@/types/portal";

export const ATTENDANCE_STATUS_CONFIG: Record<
  AttendanceStatus | "UNMARKED",
  {
    label: string;
    shortLabel: string;
    badgeVariant:
      | "success"
      | "danger"
      | "warning"
      | "royal"
      | "purple"
      | "sky"
      | "default"
      | "teal"
      | "indigo"
      | "outline";
    calendarClasses: string;
    dotColor: string;
  }
> = {
  PRESENT: {
    label: "Present",
    shortLabel: "P",
    badgeVariant: "success",
    calendarClasses: "bg-green-50 border-green-300 text-green-800",
    dotColor: "bg-[#16A34A]",
  },
  ABSENT: {
    label: "Absent",
    shortLabel: "A",
    badgeVariant: "danger",
    calendarClasses: "bg-red-50 border-red-300 text-red-800",
    dotColor: "bg-[#DC2626]",
  },
  HALF_DAY: {
    label: "Half Day",
    shortLabel: "HD",
    badgeVariant: "warning",
    calendarClasses: "bg-orange-50 border-orange-300 text-orange-800",
    dotColor: "bg-[#F59E0B]",
  },
  PAID_LEAVE: {
    label: "Paid Leave",
    shortLabel: "PL",
    badgeVariant: "royal",
    calendarClasses: "bg-blue-50 border-blue-300 text-blue-800",
    dotColor: "bg-[#2563EB]",
  },
  UNPAID_LEAVE: {
    label: "Unpaid Leave",
    shortLabel: "UL",
    badgeVariant: "purple",
    calendarClasses: "bg-purple-50 border-purple-300 text-purple-800",
    dotColor: "bg-purple-600",
  },
  HOLIDAY: {
    label: "Holiday",
    shortLabel: "H",
    badgeVariant: "sky",
    calendarClasses: "bg-sky-50 border-sky-300 text-sky-800",
    dotColor: "bg-sky-500",
  },
  WEEKLY_OFF: {
    label: "Weekly Off",
    shortLabel: "WO",
    badgeVariant: "default",
    calendarClasses: "bg-slate-100 border-slate-300 text-slate-600",
    dotColor: "bg-slate-400",
  },
  SITE_VISIT: {
    label: "Site Visit",
    shortLabel: "SV",
    badgeVariant: "teal",
    calendarClasses: "bg-teal-50 border-teal-300 text-teal-800",
    dotColor: "bg-teal-600",
  },
  WORK_FROM_HOME: {
    label: "Work From Home",
    shortLabel: "WFH",
    badgeVariant: "indigo",
    calendarClasses: "bg-indigo-50 border-indigo-300 text-indigo-800",
    dotColor: "bg-indigo-600",
  },
  UNMARKED: {
    label: "Unmarked",
    shortLabel: "—",
    badgeVariant: "outline",
    calendarClasses: "bg-white border-slate-200 text-slate-500",
    dotColor: "bg-slate-300",
  },
};

export function AttendanceStatusBadge({
  status,
}: {
  status: AttendanceStatus | "UNMARKED";
}) {
  const cfg = ATTENDANCE_STATUS_CONFIG[status] ?? ATTENDANCE_STATUS_CONFIG.UNMARKED;
  return <Badge variant={cfg.badgeVariant}>{cfg.label}</Badge>;
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  if (status === "APPROVED") return <Badge variant="success">Approved</Badge>;
  if (status === "REJECTED") return <Badge variant="danger">Rejected</Badge>;
  return <Badge variant="warning">Pending</Badge>;
}

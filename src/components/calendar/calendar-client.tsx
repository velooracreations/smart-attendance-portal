"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  PenSquare,
  Route,
} from "lucide-react";
import type { DailyResolvedDay } from "@/lib/calculations/monthly-engine";
import {
  formatISTDateLabel,
  formatISTTime,
  getISTDayName,
  getISTDayOfWeek,
} from "@/lib/calculations/ist-time";
import { formatInTimeZone } from "date-fns-tz";
import { cn, formatMinutesToHours } from "@/lib/utils";
import type { SiteVisit, TravelRecord } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ATTENDANCE_STATUS_CONFIG,
  AttendanceStatusBadge,
} from "@/components/ui/status-badge";
import { saveManualAttendanceAction } from "@/lib/actions/attendance-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

interface CalendarClientProps {
  year: number;
  month: number;
  monthLabel: string;
  resolvedDays: DailyResolvedDay[];
  siteVisits: SiteVisit[];
  travelRecords: TravelRecord[];
  allowUserEdit: boolean;
  isAdmin: boolean;
  isPersonal: boolean;
  defaultStartTime?: string;
  defaultEndTime?: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function isoToISTHHMM(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return formatInTimeZone(new Date(iso), "Asia/Kolkata", "HH:mm");
  } catch {
    return "";
  }
}

export function CalendarClient({
  year,
  month,
  monthLabel,
  resolvedDays,
  siteVisits,
  travelRecords,
  allowUserEdit,
  isAdmin,
  isPersonal,
  defaultStartTime = "09:30",
  defaultEndTime = "18:30",
}: CalendarClientProps) {
  const router = useRouter();
  const [selectedDay, setSelectedDay] = useState<DailyResolvedDay | null>(null);
  const [quickEditMode, setQuickEditMode] = useState(false);
  const [quickStatus, setQuickStatus] = useState<string>("PRESENT");
  const [quickIn, setQuickIn] = useState(defaultStartTime);
  const [quickOut, setQuickOut] = useState(defaultEndTime);
  const [saving, setSaving] = useState(false);

  const firstDayOffset = resolvedDays[0]
    ? getISTDayOfWeek(resolvedDays[0].date)
    : 0;

  const navigateMonth = (delta: number) => {
    let targetMonth = month + delta;
    let targetYear = year;
    if (targetMonth < 1) {
      targetMonth = 12;
      targetYear -= 1;
    } else if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
    router.push(`/calendar?year=${targetYear}&month=${targetMonth}`);
  };

  const daySiteVisits = selectedDay
    ? siteVisits.filter((sv) => sv.visit_date === selectedDay.date)
    : [];
  const dayTravels = selectedDay
    ? travelRecords.filter((tr) => tr.travel_date === selectedDay.date)
    : [];

  const canEdit = isAdmin || isPersonal || allowUserEdit;
  const allowAllStatuses = isAdmin || isPersonal;

  const handleSaveQuickAttendance = async () => {
    if (!selectedDay) return;
    setSaving(true);
    const res = await saveManualAttendanceAction({
      attendanceDate: selectedDay.date,
      status: quickStatus,
      checkInTime: quickIn || null,
      checkOutTime: quickOut || null,
      breakMinutes: 0,
      correctionReason: selectedDay.record ? "Updated from calendar" : null,
    });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Attendance updated for " + selectedDay.date);
    setQuickEditMode(false);
    setSelectedDay(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Monthly Calendar</h1>
          <p className="text-sm text-slate-600">
            Click any date to inspect attendance, site visits, travel records, or log an entry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigateMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </Button>
          <span className="min-w-[140px] text-center font-bold text-[#172554] text-sm sm:text-base">
            {monthLabel}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigateMonth(1)}
            aria-label="Next month"
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Color Legend */}
      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          {(
            [
              "PRESENT",
              "ABSENT",
              "HALF_DAY",
              "PAID_LEAVE",
              "UNPAID_LEAVE",
              "HOLIDAY",
              "WEEKLY_OFF",
              "SITE_VISIT",
              "WORK_FROM_HOME",
            ] as const
          ).map((status) => {
            const cfg = ATTENDANCE_STATUS_CONFIG[status];
            return (
              <div key={status} className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                <span className={cn("h-2.5 w-2.5 rounded-full", cfg.dotColor)} />
                <span>{cfg.label}</span>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Responsive Calendar Grid */}
      <Card>
        <CardHeader className="pb-3 px-3 sm:px-6">
          <CardTitle className="text-base text-[#172554]">{monthLabel}</CardTitle>
        </CardHeader>
        <CardContent className="px-2.5 sm:px-6">
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-[11px] sm:text-xs font-semibold text-slate-600 uppercase py-1"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {Array.from({ length: firstDayOffset }).map((_, idx) => (
              <div key={`empty-${idx}`} className="min-h-[54px] sm:min-h-[96px]" />
            ))}

            {resolvedDays.map((day, idx) => {
              const cfg =
                ATTENDANCE_STATUS_CONFIG[day.effectiveStatus] ??
                ATTENDANCE_STATUS_CONFIG.UNMARKED;
              const dayNumber = Number(day.date.slice(8));
              const monthNum = Number(day.date.slice(5, 7));
              const prevMonthNum =
                idx > 0 ? Number(resolvedDays[idx - 1].date.slice(5, 7)) : monthNum;
              const showMonthTag = idx === 0 || monthNum !== prevMonthNum;
              const monthShort = [
                "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
              ][monthNum - 1];

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => {
                    setSelectedDay(day);
                    setQuickStatus(
                      ["PRESENT", "HALF_DAY", "WORK_FROM_HOME", "SITE_VISIT"].includes(
                        day.effectiveStatus
                      ) || allowAllStatuses
                        ? day.effectiveStatus === "UNMARKED"
                          ? "PRESENT"
                          : day.effectiveStatus
                        : "PRESENT"
                    );
                    setQuickIn(
                      isoToISTHHMM(day.record?.check_in_at) || defaultStartTime
                    );
                    setQuickOut(
                      isoToISTHHMM(day.record?.check_out_at) || defaultEndTime
                    );
                    setQuickEditMode(false);
                  }}
                  className={cn(
                    "min-h-[54px] sm:min-h-[96px] rounded-lg sm:rounded-xl border p-1 sm:p-2.5 text-left flex flex-col justify-between transition-all hover:ring-2 hover:ring-[#2563EB] cursor-pointer",
                    cfg.calendarClasses
                  )}
                >
                  <div className="flex items-center justify-between gap-0.5 w-full">
                    <span className="text-xs sm:text-sm font-bold">
                      {dayNumber}
                      {showMonthTag && (
                        <span className="ml-0.5 text-[9px] sm:text-[10px] font-semibold opacity-75">
                          {monthShort}
                        </span>
                      )}
                    </span>
                    <span className="hidden sm:inline text-[10px] font-semibold uppercase tracking-tight">
                      {cfg.shortLabel}
                    </span>
                  </div>

                  <div className="space-y-1 w-full">
                    <p className="text-[10px] font-medium truncate sm:block hidden">
                      {cfg.label}
                    </p>
                    <div className="flex items-center gap-1 sm:hidden">
                      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dotColor)} />
                      {day.siteVisitsCount > 0 && (
                        <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
                      )}
                      {day.travelCount > 0 && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                      )}
                    </div>
                    <div className="hidden sm:flex flex-wrap gap-1">
                      {day.siteVisitsCount > 0 && (
                        <span className="inline-flex items-center rounded bg-teal-700/15 px-1 py-0.5 text-[9px] font-semibold text-teal-900">
                          {day.siteVisitsCount} SV
                        </span>
                      )}
                      {day.travelCount > 0 && (
                        <span className="inline-flex items-center rounded bg-blue-700/15 px-1 py-0.5 text-[9px] font-semibold text-blue-900">
                          {day.travelCount} TR
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Date Detail Modal */}
      <Dialog open={Boolean(selectedDay)} onOpenChange={(o) => !o && setSelectedDay(null)}>
        <DialogContent className="max-w-lg">
          {selectedDay && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between pr-6">
                  <span>
                    {formatISTDateLabel(selectedDay.date)} ({getISTDayName(selectedDay.date)})
                  </span>
                  <AttendanceStatusBadge status={selectedDay.effectiveStatus} />
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 text-sm mt-1">
                {selectedDay.holiday && (
                  <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900">
                    <strong>Holiday:</strong> {selectedDay.holiday.holiday_name} (
                    {selectedDay.holiday.holiday_type})
                  </div>
                )}

                {selectedDay.approvedLeave && (
                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                    <strong>Approved Leave:</strong> {selectedDay.approvedLeave.leave_type} —{" "}
                    {selectedDay.approvedLeave.reason}
                  </div>
                )}

                {selectedDay.record ? (
                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">Check-In (IST)</span>
                      <span className="font-mono font-semibold">
                        {formatISTTime(selectedDay.record.check_in_at)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">Check-Out (IST)</span>
                      <span className="font-mono font-semibold">
                        {formatISTTime(selectedDay.record.check_out_at)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">Working Duration</span>
                      <span className="font-mono font-semibold text-[#2563EB]">
                        {formatMinutesToHours(selectedDay.record.total_working_minutes)}
                      </span>
                    </div>
                    {selectedDay.record.remarks && (
                      <p className="text-xs text-slate-600 pt-1 border-t border-slate-200">
                        {selectedDay.record.remarks}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No attendance check-in record logged on this date.
                  </p>
                )}

                {daySiteVisits.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-teal-600" /> Site Visits (
                      {daySiteVisits.length})
                    </p>
                    {daySiteVisits.map((sv) => (
                      <div
                        key={sv.id}
                        className="rounded-lg border border-slate-200 p-2.5 text-xs"
                      >
                        <p className="font-semibold text-slate-900">
                          {sv.company_name} — {sv.client_name}
                        </p>
                        <p className="text-slate-500">{sv.site_location}</p>
                      </div>
                    ))}
                  </div>
                )}

                {dayTravels.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Route className="h-3.5 w-3.5 text-[#2563EB]" /> Travel Records (
                      {dayTravels.length})
                    </p>
                    {dayTravels.map((tr) => (
                      <div
                        key={tr.id}
                        className="rounded-lg border border-slate-200 p-2.5 text-xs flex justify-between"
                      >
                        <span>
                          {tr.starting_location} → {tr.destination}
                        </span>
                        <span className="font-semibold">{tr.distance_km} km</span>
                      </div>
                    ))}
                  </div>
                )}

                {canEdit && !quickEditMode && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button size="sm" onClick={() => setQuickEditMode(true)}>
                      <PenSquare className="h-3.5 w-3.5" />
                      {selectedDay.record ? "Edit Attendance" : "Add Attendance"}
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/site-visits?date=${selectedDay.date}`}>
                        Log Site Visit
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/travel?date=${selectedDay.date}`}>
                        Log Travel
                      </Link>
                    </Button>
                  </div>
                )}

                {canEdit && quickEditMode && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                    <p className="text-xs font-semibold text-[#172554] flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" /> Save Attendance for{" "}
                      {selectedDay.date}
                    </p>
                    <div className="space-y-1">
                      <Label htmlFor="quickStatus" className="text-xs">
                        Status
                      </Label>
                      <Select value={quickStatus} onValueChange={setQuickStatus}>
                        <SelectTrigger id="quickStatus" aria-label="Status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="PRESENT">Present</SelectItem>
                          <SelectItem value="HALF_DAY">Half Day</SelectItem>
                          <SelectItem value="WORK_FROM_HOME">Work From Home</SelectItem>
                          <SelectItem value="SITE_VISIT">Site Visit</SelectItem>
                          {allowAllStatuses && (
                            <>
                              <SelectItem value="PAID_LEAVE">Paid Leave</SelectItem>
                              <SelectItem value="UNPAID_LEAVE">Unpaid Leave</SelectItem>
                              <SelectItem value="HOLIDAY">Holiday</SelectItem>
                              <SelectItem value="ABSENT">Absent</SelectItem>
                            </>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label htmlFor="quickIn" className="text-xs">
                          Check-In (IST)
                        </Label>
                        <Input
                          id="quickIn"
                          type="time"
                          value={quickIn}
                          onChange={(e) => setQuickIn(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="quickOut" className="text-xs">
                          Check-Out (IST)
                        </Label>
                        <Input
                          id="quickOut"
                          type="time"
                          value={quickOut}
                          onChange={(e) => setQuickOut(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setQuickEditMode(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        disabled={saving}
                        onClick={handleSaveQuickAttendance}
                      >
                        {saving ? "Saving..." : "Save"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

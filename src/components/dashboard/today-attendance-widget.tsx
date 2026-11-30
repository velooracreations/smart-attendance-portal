"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  PenSquare,
} from "lucide-react";
import { toast } from "sonner";
import { checkInAction, checkOutAction } from "@/lib/actions/attendance-actions";
import {
  formatISTDateLabel,
  formatISTTime,
  getISTDayName,
} from "@/lib/calculations/ist-time";
import { formatMinutesToHours } from "@/lib/utils";
import type { AttendanceRecord } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceStatusBadge } from "@/components/ui/status-badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TodayAttendanceWidgetProps {
  todayIST: string;
  todayRecord: AttendanceRecord | null;
}

export function TodayAttendanceWidget({
  todayIST,
  todayRecord,
}: TodayAttendanceWidgetProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<"in" | "out" | null>(null);
  const [mode, setMode] = useState<"PRESENT" | "WORK_FROM_HOME" | "SITE_VISIT">(
    "PRESENT"
  );
  const [locationText, setLocationText] = useState("");
  const [isEarlyLeave, setIsEarlyLeave] = useState(false);
  const [earlyLeaveReason, setEarlyLeaveReason] = useState("");
  const [nowTick, setNowTick] = useState(() => Date.now());

  const openSession = todayRecord?.sessions?.find((s) => !s.check_out_at) ?? null;
  const isCheckedIn = Boolean(openSession);

  useEffect(() => {
    if (!isCheckedIn) return;
    const timer = setInterval(() => setNowTick(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [isCheckedIn]);

  const completedSessionMinutes = (todayRecord?.sessions ?? [])
    .filter((s) => Boolean(s.check_out_at))
    .reduce((acc, s) => acc + (s.duration_minutes || 0), 0);

  const liveOpenMinutes = openSession
    ? Math.max(
        0,
        Math.floor((nowTick - new Date(openSession.check_in_at).getTime()) / 60_000)
      )
    : 0;

  const displayedTotalMinutes =
    todayRecord?.sessions && todayRecord.sessions.length > 0
      ? completedSessionMinutes + liveOpenMinutes
      : todayRecord?.total_working_minutes ?? 0;

  const handleCheckIn = async () => {
    setLoading("in");
    const res = await checkInAction({
      mode,
      locationText: locationText.trim() || undefined,
    });
    setLoading(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success("Checked in successfully (IST)");
    setLocationText("");
    router.refresh();
  };

  const handleCheckOut = async () => {
    setLoading("out");
    const res = await checkOutAction({
      locationText: locationText.trim() || undefined,
      isEarlyLeave,
      earlyLeaveReason: isEarlyLeave ? earlyLeaveReason.trim() : undefined,
    });
    setLoading(null);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(
      isEarlyLeave
        ? "Checked out with Early Leave recorded (IST)"
        : "Checked out successfully (IST)"
    );
    setIsEarlyLeave(false);
    setEarlyLeaveReason("");
    router.refresh();
  };

  return (
    <Card className="border-slate-200 overflow-hidden">
      <CardHeader className="bg-[#172554] text-white pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-blue-200 uppercase tracking-wider">
              Today&apos;s Attendance (IST)
            </p>
            <CardTitle className="text-xl text-white mt-1">
              {formatISTDateLabel(todayIST)} · {getISTDayName(todayIST)}
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <AttendanceStatusBadge status={todayRecord?.status ?? "UNMARKED"} />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <p className="text-xs font-medium text-slate-600">First Check-In</p>
            <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
              {formatISTTime(todayRecord?.check_in_at)}
            </p>
            {todayRecord?.is_late && (
              <p className="text-[11px] font-medium text-amber-700 mt-0.5">
                Late by {todayRecord.late_arrival_minutes} mins
              </p>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <p className="text-xs font-medium text-slate-600">Last Check-Out</p>
            <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
              {isCheckedIn ? "Active Session" : formatISTTime(todayRecord?.check_out_at)}
            </p>
            {todayRecord?.is_early_departure && !isCheckedIn && (
              <p className="text-[11px] font-medium text-amber-700 mt-0.5">
                Early by {todayRecord.early_departure_minutes} mins
              </p>
            )}
          </div>

          <div className="rounded-xl bg-blue-50/70 border border-blue-200/80 p-3.5">
            <p className="text-xs font-medium text-[#172554]">Total Working Duration</p>
            <p className="text-lg font-bold text-[#2563EB] mt-1 font-mono flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              {formatMinutesToHours(displayedTotalMinutes)}
            </p>
            {todayRecord?.sessions && todayRecord.sessions.length > 1 && (
              <p className="text-[11px] text-slate-600 mt-0.5">
                {todayRecord.sessions.length} split work sessions today
              </p>
            )}
          </div>
        </div>

        {/* Work Mode & Location */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            value={mode}
            onValueChange={(v) =>
              setMode(v as "PRESENT" | "WORK_FROM_HOME" | "SITE_VISIT")
            }
            disabled={isCheckedIn}
          >
            <SelectTrigger aria-label="Attendance work mode">
              <SelectValue placeholder="Select work mode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PRESENT">Office (Present)</SelectItem>
              <SelectItem value="WORK_FROM_HOME">Work From Home</SelectItem>
              <SelectItem value="SITE_VISIT">Client Site Visit</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative">
            <MapPin className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
            <Input
              aria-label="Optional location or client site note"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="Optional location / client site note"
              className="pl-9"
            />
          </div>
        </div>

        {/* Early Leave Option for Active Session */}
        {isCheckedIn && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isEarlyLeave}
                onChange={(e) => setIsEarlyLeave(e.target.checked)}
                className="h-4 w-4 rounded border-amber-300 text-[#2563EB] focus:ring-blue-500"
              />
              <span className="text-xs font-semibold text-amber-900">
                Mark as Early Leave / Early Departure
              </span>
            </label>
            {isEarlyLeave && (
              <Input
                placeholder="Reason for early departure (e.g. Doctor appointment, Personal emergency)"
                value={earlyLeaveReason}
                onChange={(e) => setEarlyLeaveReason(e.target.value)}
                className="text-xs bg-white border-amber-300"
              />
            )}
          </div>
        )}

        {/* Large Mobile-Friendly Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Button
            type="button"
            variant="success"
            size="xl"
            className="w-full"
            disabled={isCheckedIn || loading !== null}
            onClick={handleCheckIn}
          >
            {loading === "in" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <LogIn className="h-5 w-5" />
            )}
            {todayRecord && !isCheckedIn ? "CHECK IN AGAIN (SPLIT SHIFT)" : "CHECK IN"}
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="xl"
            className="w-full"
            disabled={!isCheckedIn || loading !== null}
            onClick={handleCheckOut}
          >
            {loading === "out" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <LogOut className="h-5 w-5" />
            )}
            CHECK OUT
          </Button>
        </div>

        <div className="flex items-center justify-between pt-1 text-xs text-slate-500 border-t border-slate-100">
          <span>Timestamps captured automatically in Asia/Kolkata (IST).</span>
          <Link
            href="/attendance"
            className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
          >
            <PenSquare className="h-3.5 w-3.5" />
            Manual Entry / Correction
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

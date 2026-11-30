"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Compass,
  FileText,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { checkInAction, checkOutAction } from "@/lib/actions/attendance-actions";
import {
  formatISTDateLabel,
  formatISTTime,
  getISTDayName,
} from "@/lib/calculations/ist-time";
import { cn, formatMinutesToHours } from "@/lib/utils";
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
    <Card className="rounded-2xl border-slate-200/80 shadow-[0_4px_24px_rgba(0,0,0,0.03)] overflow-hidden bg-white">
      {/* Modern Gradient Card Header */}
      <CardHeader className="bg-gradient-to-r from-[#0F172A] via-[#172554] to-[#1E1B4B] text-white p-5 sm:p-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 rounded-full bg-blue-400 animate-pulse" />
              <p className="text-xs font-semibold text-blue-200 uppercase tracking-widest">
                Real-Time Attendance (IST)
              </p>
            </div>
            <CardTitle className="text-xl sm:text-2xl text-white mt-1.5 font-bold tracking-tight">
              {formatISTDateLabel(todayIST)} · {getISTDayName(todayIST)}
            </CardTitle>
          </div>

          <div className="flex items-center gap-2.5">
            {isCheckedIn && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                Active Session
              </span>
            )}
            <AttendanceStatusBadge status={todayRecord?.status ?? "UNMARKED"} />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6 space-y-5">
        {/* Metric Cards Row - 3-Column Compact Ribbon on Mobile */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
          <div className="rounded-xl bg-gradient-to-br from-slate-50 to-slate-100/50 border border-slate-200/70 p-2.5 sm:p-4 transition-all">
            <p className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
              First In
            </p>
            <p className="text-sm sm:text-xl font-bold text-slate-900 mt-1 font-mono tracking-tight truncate">
              {formatISTTime(todayRecord?.check_in_at)}
            </p>
            {todayRecord?.is_late ? (
              <span className="inline-flex items-center text-[9px] sm:text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded mt-1 border border-amber-200/60 truncate">
                Late {todayRecord.late_arrival_minutes}m
              </span>
            ) : todayRecord?.check_in_at ? (
              <span className="text-[9px] sm:text-[11px] font-medium text-emerald-600 mt-0.5 block truncate">
                On Time
              </span>
            ) : (
              <span className="text-[9px] sm:text-[11px] text-slate-400 mt-0.5 block truncate">
                Pending
              </span>
            )}
          </div>

          <div className="rounded-xl bg-gradient-to-br from-slate-50 to-slate-100/50 border border-slate-200/70 p-2.5 sm:p-4 transition-all">
            <p className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
              Last Out
            </p>
            <p className="text-sm sm:text-xl font-bold text-slate-900 mt-1 font-mono tracking-tight truncate">
              {isCheckedIn ? (
                <span className="text-emerald-600 font-sans text-xs sm:text-lg flex items-center gap-1">
                  <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Running
                </span>
              ) : (
                formatISTTime(todayRecord?.check_out_at)
              )}
            </p>
            {todayRecord?.is_early_departure && !isCheckedIn ? (
              <span className="inline-flex items-center text-[9px] sm:text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded mt-1 border border-amber-200/60 truncate">
                Early {todayRecord.early_departure_minutes}m
              </span>
            ) : !isCheckedIn && todayRecord?.check_out_at ? (
              <span className="text-[9px] sm:text-[11px] font-medium text-slate-500 mt-0.5 block truncate">
                Shift ended
              </span>
            ) : null}
          </div>

          <div className="rounded-xl bg-gradient-to-br from-blue-50/70 to-indigo-50/40 border border-blue-200/70 p-2.5 sm:p-4 transition-all">
            <p className="text-[10px] sm:text-xs font-semibold text-[#172554] uppercase tracking-wider truncate">
              Duration
            </p>
            <p className="text-sm sm:text-xl font-bold text-[#2563EB] mt-1 font-mono flex items-center gap-1 truncate">
              <Clock className="h-3.5 w-3.5 sm:h-5 sm:w-5 text-[#2563EB] shrink-0" />
              {formatMinutesToHours(displayedTotalMinutes)}
            </p>
            {todayRecord?.sessions && todayRecord.sessions.length > 1 ? (
              <span className="text-[9px] sm:text-[11px] font-medium text-blue-700 mt-0.5 block truncate">
                {todayRecord.sessions.length} sessions
              </span>
            ) : (
              <span className="text-[9px] sm:text-[11px] text-blue-600/70 mt-0.5 block truncate">
                Active total
              </span>
            )}
          </div>
        </div>

        {/* Work Mode & Client Note */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <Select
            value={mode}
            onValueChange={(v) =>
              setMode(v as "PRESENT" | "WORK_FROM_HOME" | "SITE_VISIT")
            }
            disabled={isCheckedIn}
          >
            <SelectTrigger aria-label="Attendance work mode" className="rounded-xl h-11 border-slate-200 bg-slate-50/60">
              <SelectValue placeholder="Select work mode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PRESENT">🏢 Office (Present)</SelectItem>
              <SelectItem value="WORK_FROM_HOME">🏠 Work From Home</SelectItem>
              <SelectItem value="SITE_VISIT">🚗 Client Site Visit</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative">
            <MapPin className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
            <Input
              aria-label="Optional location or client site note"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="Optional location / client site note"
              className="pl-9.5 rounded-xl h-11 border-slate-200 bg-slate-50/60"
            />
          </div>
        </div>

        {/* Early Leave Option when checked in */}
        {isCheckedIn && (
          <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 p-4 space-y-2.5 transition-all">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isEarlyLeave}
                onChange={(e) => setIsEarlyLeave(e.target.checked)}
                className="h-4 w-4 rounded border-amber-300 text-[#2563EB] focus:ring-blue-500 cursor-pointer"
              />
              <span className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                <span>🚪</span> Mark as Early Leave / Early Departure
              </span>
            </label>
            {isEarlyLeave && (
              <Input
                placeholder="Reason for early departure (e.g. Doctor appointment, Personal emergency)"
                value={earlyLeaveReason}
                onChange={(e) => setEarlyLeaveReason(e.target.value)}
                className="text-xs bg-white border-amber-300 rounded-lg h-9"
              />
            )}
          </div>
        )}

        {/* Large Aesthetic Action Buttons */}
        <div className="flex flex-col sm:grid sm:grid-cols-2 gap-3.5 pt-1">
          <Button
            type="button"
            className={cn(
              "w-full h-12 sm:h-13 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm sm:text-base shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all cursor-pointer",
              isCheckedIn ? "order-2 sm:order-1 opacity-70" : "order-1"
            )}
            disabled={isCheckedIn || loading !== null}
            onClick={handleCheckIn}
          >
            {loading === "in" ? (
              <Loader2 className="h-5 w-5 animate-spin mr-1.5" />
            ) : (
              <LogIn className="h-5 w-5 mr-1.5" />
            )}
            {todayRecord && !isCheckedIn ? "CHECK IN AGAIN (SPLIT SHIFT)" : "CHECK IN (IST)"}
          </Button>

          <Button
            type="button"
            className={cn(
              "w-full h-12 sm:h-13 rounded-2xl bg-gradient-to-r from-rose-600 via-rose-500 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-bold text-sm sm:text-base shadow-md shadow-rose-600/20 active:scale-[0.98] transition-all cursor-pointer",
              isCheckedIn ? "order-1 sm:order-2 ring-2 ring-rose-300 shadow-rose-600/30" : "order-2 opacity-70"
            )}
            disabled={!isCheckedIn || loading !== null}
            onClick={handleCheckOut}
          >
            {loading === "out" ? (
              <Loader2 className="h-5 w-5 animate-spin mr-1.5" />
            ) : (
              <LogOut className="h-5 w-5 mr-1.5" />
            )}
            CHECK OUT
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-2 text-xs text-slate-500 border-t border-slate-100 gap-2">
          <span className="flex items-center gap-1">
            <Compass className="h-3.5 w-3.5 text-slate-400" />
            Timestamps calculated in Asia/Kolkata (IST).
          </span>
          <Link
            href="/attendance"
            className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
          >
            <FileText className="h-3.5 w-3.5" /> View Full Attendance Log →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

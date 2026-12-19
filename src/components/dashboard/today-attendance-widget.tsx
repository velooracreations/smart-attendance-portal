"use client";

import { useEffect, useRef, useState } from "react";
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
  PenSquare,
  Radar,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { formatInTimeZone } from "date-fns-tz";
import {
  checkInAction,
  checkOutAction,
  saveManualAttendanceAction,
} from "@/lib/actions/attendance-actions";
import { checkGeofence, type GeofenceConfig } from "@/lib/calculations/geofence";
import {
  formatISTDateLabel,
  formatISTTime,
  getISTDayName,
} from "@/lib/calculations/ist-time";
import { cn, formatMinutesToHours } from "@/lib/utils";
import type { AttendanceRecord } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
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
  geofenceConfig?: GeofenceConfig | null;
}

export function TodayAttendanceWidget({
  todayIST,
  todayRecord,
  geofenceConfig,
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

  // ── Quick Edit Today's Times (for GPS/lock-screen corrections) ────────────
  const [editOpen, setEditOpen] = useState(false);
  const [editIn, setEditIn] = useState("");
  const [editOut, setEditOut] = useState("");
  const [editReason, setEditReason] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // ── Smart Geofence live state ─────────────────────────────────────────────
  const geoActive = Boolean(
    geofenceConfig?.enabled &&
      geofenceConfig.latitude !== null &&
      geofenceConfig.longitude !== null
  );
  const [geoDistance, setGeoDistance] = useState<number | null>(null);
  const [geoInside, setGeoInside] = useState<boolean | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [exitCountdownSec, setExitCountdownSec] = useState<number | null>(null);

  const exitDeadlineRef = useRef<number | null>(null);
  const autoActionInFlightRef = useRef(false);
  const hasAutoCheckedInRef = useRef(false);
  const hasAutoCheckedOutRef = useRef(false);
  const wasOutsideRef = useRef(false);

  const openSession = todayRecord?.sessions?.find((s) => !s.check_out_at) ?? null;
  const isCheckedIn = Boolean(openSession);
  const isOfficeSession =
    !todayRecord?.status || todayRecord.status === "PRESENT";

  useEffect(() => {
    if (!isCheckedIn) return;
    const timer = setInterval(() => setNowTick(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [isCheckedIn]);

  // Live GPS geofence watcher (active while this portal tab is open)
  useEffect(() => {
    if (!geoActive || !geofenceConfig) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("GPS not supported in this browser.");
      return;
    }

    const officeLat = geofenceConfig.latitude!;
    const officeLng = geofenceConfig.longitude!;
    const radius = geofenceConfig.radius_meters || 100;
    const graceMs = Math.max(1, geofenceConfig.exit_grace_minutes || 5) * 60_000;
    // Far-exit threshold: beyond 500m (or 3x radius), clearly left office (not indoor drift)
    const farExitMeters = Math.max(500, radius * 3);
    const exitStorageKey = `veloora_geofence_exit_${todayIST}`;

    const clearExitTimer = () => {
      exitDeadlineRef.current = null;
      setExitCountdownSec(null);
      try {
        localStorage.removeItem(exitStorageKey);
      } catch {
        // Ignore storage errors
      }
    };

    const runAutoCheckOut = async (distanceMeters: number) => {
      if (hasAutoCheckedOutRef.current || autoActionInFlightRef.current) return;
      autoActionInFlightRef.current = true;
      hasAutoCheckedOutRef.current = true;
      clearExitTimer();
      const res = await checkOutAction({
        locationText: `Auto Geofence Exit (${distanceMeters}m away)`,
      });
      autoActionInFlightRef.current = false;
      if (res.ok) {
        toast.success(
          `Auto Checked Out (IST) — ${distanceMeters}m from office`
        );
        router.refresh();
      } else {
        hasAutoCheckedOutRef.current = false;
      }
    };

    // Restore persisted exit deadline across tab reloads / phone sleep
    if (!exitDeadlineRef.current) {
      try {
        const saved = localStorage.getItem(exitStorageKey);
        if (saved) {
          const parsed = Number(saved);
          if (!Number.isNaN(parsed) && parsed > 0) {
            exitDeadlineRef.current = parsed;
          }
        }
      } catch {
        // Ignore storage errors
      }
    }

    let lastDistance = 0;

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        setGeoError(null);
        const { inside, distanceMeters } = checkGeofence(
          pos.coords.latitude,
          pos.coords.longitude,
          officeLat,
          officeLng,
          radius
        );
        lastDistance = distanceMeters;
        setGeoDistance(distanceMeters);
        setGeoInside(inside);

        if (inside) {
          // Cancel any pending exit countdown (prevents indoor GPS drift false punch-out)
          clearExitTimer();
          hasAutoCheckedOutRef.current = false;

          // Determine if this is a first arrival or a valid split-shift return (e.g., back from lunch)
          const isFirstArrivalToday = !todayRecord?.check_in_at;
          const lastCheckOutMs = todayRecord?.check_out_at
            ? new Date(todayRecord.check_out_at).getTime()
            : 0;
          const cooldownPassed =
            lastCheckOutMs === 0 || Date.now() - lastCheckOutMs >= 2 * 60_000;
          const isSplitShiftReturn =
            Boolean(todayRecord?.check_in_at) &&
            wasOutsideRef.current &&
            cooldownPassed;

          // Auto Check-In on first arrival OR when returning from outside (lunch/errand)
          if (
            geofenceConfig.auto_punch &&
            !isCheckedIn &&
            (isFirstArrivalToday || isSplitShiftReturn) &&
            !hasAutoCheckedInRef.current &&
            !autoActionInFlightRef.current
          ) {
            autoActionInFlightRef.current = true;
            hasAutoCheckedInRef.current = true;
            wasOutsideRef.current = false;
            const res = await checkInAction({
              mode: "PRESENT",
              locationText: isSplitShiftReturn
                ? `Auto Geofence Return (${distanceMeters}m from office)`
                : `Auto Geofence (${distanceMeters}m from office)`,
            });
            autoActionInFlightRef.current = false;
            if (res.ok) {
              toast.success(
                isSplitShiftReturn
                  ? `Auto Checked In (Split Shift) — ${distanceMeters}m from office`
                  : `Auto Checked In (IST) — ${distanceMeters}m from office`
              );
              router.refresh();
            } else {
              hasAutoCheckedInRef.current = false;
            }
          }
        } else {
          // Mark that the user actually left the office area (enables auto re-check-in on return)
          wasOutsideRef.current = true;
          hasAutoCheckedInRef.current = false;

          // Outside office range: only act for active office sessions
          if (isCheckedIn && isOfficeSession && geofenceConfig.auto_punch) {
            // Immediate checkout when clearly far away (no waiting 5-15 min at 3 km!)
            if (distanceMeters >= farExitMeters) {
              await runAutoCheckOut(distanceMeters);
              return;
            }

            if (!exitDeadlineRef.current) {
              const deadline = Date.now() + graceMs;
              exitDeadlineRef.current = deadline;
              try {
                localStorage.setItem(exitStorageKey, String(deadline));
              } catch {
                // Ignore storage errors
              }
            }
            const remainingMs = exitDeadlineRef.current - Date.now();
            setExitCountdownSec(Math.max(0, Math.ceil(remainingMs / 1000)));

            if (remainingMs <= 0) {
              await runAutoCheckOut(distanceMeters);
            }
          } else {
            clearExitTimer();
          }
        }
      },
      (err) => {
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied"
            : "Waiting for GPS signal"
        );
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 }
    );

    // Independent timer: fires auto-checkout the exact second grace period ends
    // even if GPS does not emit a new coordinate update
    const countdownTimer = setInterval(() => {
      if (!exitDeadlineRef.current) return;
      if (!isCheckedIn || !isOfficeSession || !geofenceConfig.auto_punch) {
        clearExitTimer();
        return;
      }
      const remMs = exitDeadlineRef.current - Date.now();
      setExitCountdownSec(Math.max(0, Math.ceil(remMs / 1000)));
      if (remMs <= 0) {
        void runAutoCheckOut(lastDistance);
      }
    }, 1000);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      clearInterval(countdownTimer);
    };
  }, [geoActive, geofenceConfig, isCheckedIn, isOfficeSession, router, todayIST, todayRecord?.check_in_at, todayRecord?.check_out_at]);

  // Working Hours Calculation: strictly Checkout - Check-in (minus break_minutes if any)
  const firstInMs = todayRecord?.check_in_at
    ? new Date(todayRecord.check_in_at).getTime()
    : null;
  const endMs = isCheckedIn
    ? nowTick
    : todayRecord?.check_out_at
    ? new Date(todayRecord.check_out_at).getTime()
    : null;
  const grossSpanMinutes =
    firstInMs !== null && endMs !== null && endMs >= firstInMs
      ? Math.floor((endMs - firstInMs) / 60_000)
      : todayRecord?.total_working_minutes ?? 0;
  const displayedTotalMinutes = Math.max(
    0,
    grossSpanMinutes - (todayRecord?.break_minutes ?? 0)
  );

  const isoToHHMM = (iso: string | null | undefined) => {
    if (!iso) return "";
    try {
      return formatInTimeZone(new Date(iso), "Asia/Kolkata", "HH:mm");
    } catch {
      return "";
    }
  };

  const openQuickEdit = () => {
    setEditIn(isoToHHMM(todayRecord?.check_in_at));
    setEditOut(isoToHHMM(todayRecord?.check_out_at));
    setEditReason("");
    setEditOpen(true);
  };

  const handleSaveQuickEdit = async () => {
    setSavingEdit(true);
    const res = await saveManualAttendanceAction({
      attendanceDate: todayIST,
      status: todayRecord?.status || "PRESENT",
      checkInTime: editIn || null,
      checkOutTime: editOut || null,
      breakMinutes: todayRecord?.break_minutes || 0,
      locationText: todayRecord?.location_text || null,
      remarks: todayRecord?.remarks || null,
      correctionReason:
        editReason.trim() || "Manual correction (location / lock screen delay)",
    });
    setSavingEdit(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      res.pendingApproval
        ? "Correction request submitted for admin approval."
        : "Today's attendance times updated."
    );
    setEditOpen(false);
    router.refresh();
  };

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
        {/* Live Smart Geofence Status Banner */}
        {geoActive && (
          <div
            className={cn(
              "rounded-xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 transition-all",
              geoError
                ? "bg-slate-50 border-slate-200 text-slate-600"
                : geoInside
                ? "bg-emerald-50/80 border-emerald-200 text-emerald-900"
                : "bg-amber-50/80 border-amber-200 text-amber-900"
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Radar
                className={cn(
                  "h-4 w-4 shrink-0",
                  geoError
                    ? "text-slate-400"
                    : geoInside
                    ? "text-emerald-600 animate-pulse"
                    : "text-amber-600"
                )}
              />
              <span className="font-semibold truncate">
                {geoError
                  ? `Geofence: ${geoError}`
                  : geoInside === null
                  ? "Checking distance to office..."
                  : geoInside
                  ? `In Office Range · ${geoDistance}m / ${geofenceConfig?.radius_meters ?? 100}m`
                  : `Outside Office Range · ${geoDistance}m away`}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-[11px] font-semibold">
              {exitCountdownSec !== null && exitCountdownSec > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 font-mono">
                  Auto out: {Math.floor(exitCountdownSec / 60)}m{" "}
                  {String(exitCountdownSec % 60).padStart(2, "0")}s
                </span>
              ) : (
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full border",
                    geofenceConfig?.auto_punch
                      ? "bg-white/80 border-current/20"
                      : "bg-white/60 border-slate-200 text-slate-700"
                  )}
                >
                  {geofenceConfig?.auto_punch ? "Auto Punch ON" : "Prompt Mode"}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Prompt Mode actionable hints */}
        {geoActive && !geofenceConfig?.auto_punch && geoInside && !isCheckedIn && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2 text-xs text-emerald-900">
            You&apos;re inside office range ({geoDistance}m). Tap{" "}
            <strong>CHECK IN</strong> below to start your shift.
          </div>
        )}
        {geoActive &&
          !geofenceConfig?.auto_punch &&
          geoInside === false &&
          isCheckedIn &&
          isOfficeSession && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2 text-xs text-amber-900">
              You&apos;ve moved outside office range ({geoDistance}m away). Ready
              to <strong>CHECK OUT</strong>?
            </div>
          )}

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
          <div className="flex flex-wrap items-center gap-3">
            {todayRecord && (
              <button
                type="button"
                onClick={openQuickEdit}
                className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-800 hover:underline cursor-pointer"
              >
                <PenSquare className="h-3.5 w-3.5" /> Edit Today&apos;s Times
              </button>
            )}
            <Link
              href="/attendance"
              className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
            >
              <FileText className="h-3.5 w-3.5" /> View Full Attendance Log →
            </Link>
          </div>
        </div>
      </CardContent>

      {/* Quick Edit Dialog for GPS / Lock-Screen Corrections */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Today&apos;s Attendance ({todayIST})</DialogTitle>
            <DialogDescription>
              Correct your check-in or check-out time if GPS location or browser lock screen caused
              a delay. Working hours are calculated as Check-Out − Check-In.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="quickEditIn">Check-In (IST)</Label>
                <Input
                  id="quickEditIn"
                  type="time"
                  value={editIn}
                  onChange={(e) => setEditIn(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quickEditOut">Check-Out (IST)</Label>
                <Input
                  id="quickEditOut"
                  type="time"
                  value={editOut}
                  onChange={(e) => setEditOut(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quickEditReason">Reason (Optional)</Label>
              <Input
                id="quickEditReason"
                placeholder="e.g. Location drift / phone screen locked"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSaveQuickEdit}
                disabled={savingEdit}
              >
                {savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Times
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

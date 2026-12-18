"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyResolvedDay } from "@/lib/calculations/monthly-engine";
import { formatISTDateLabel } from "@/lib/calculations/ist-time";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AttendanceTrendChartProps {
  resolvedDays: DailyResolvedDay[];
  monthLabel: string;
}

export interface DayBarMeta {
  type: string;
  label: string;
  color: string;
  badgeClass: string;
}

export function getDayBarMeta(d: DailyResolvedDay): DayBarMeta {
  const workedMinutes = d.record?.total_working_minutes ?? 0;
  const isFullDayWorked = workedMinutes >= 480; // Completed 8h or more

  const hasExplicitLeaveApplication =
    d.approvedLeave?.leave_type === "SHORT_LEAVE" ||
    d.approvedLeave?.leave_type === "EARLY_LEAVE" ||
    d.approvedLeave?.duration_type === "SHORT_LEAVE" ||
    Boolean(d.record?.remarks?.toLowerCase().includes("early leave")) ||
    Boolean(d.record?.remarks?.toLowerCase().includes("short leave"));

  // Only classify as Short / Early Leave if explicitly logged as such,
  // or if early departure occurred without completing full 8h working hours
  const isShortOrEarlyLeave =
    hasExplicitLeaveApplication ||
    (Boolean(d.record?.is_early_departure) && !isFullDayWorked);

  if (isShortOrEarlyLeave) {
    return {
      type: "SHORT_LEAVE",
      label: "Short / Early Leave",
      color: "#06B6D4", // Distinct Cyan / Teal
      badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-200",
    };
  }

  const isPaidLeave =
    d.effectiveStatus === "PAID_LEAVE" ||
    d.record?.status === "PAID_LEAVE" ||
    Boolean(
      d.approvedLeave &&
      ["PAID", "CASUAL", "SICK", "EMERGENCY"].includes(d.approvedLeave.leave_type)
    );

  if (isPaidLeave) {
    return {
      type: "PAID_LEAVE",
      label: "Paid Leave",
      color: "#8B5CF6", // Distinct Purple
      badgeClass: "bg-purple-50 text-purple-800 border-purple-200",
    };
  }

  if (d.effectiveStatus === "HALF_DAY" || d.record?.status === "HALF_DAY") {
    return {
      type: "HALF_DAY",
      label: "Half Day",
      color: "#F59E0B", // Amber
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }

  if (
    d.effectiveStatus === "WORK_FROM_HOME" ||
    d.record?.status === "WORK_FROM_HOME"
  ) {
    return {
      type: "WORK_FROM_HOME",
      label: "Work From Home",
      color: "#10B981", // Emerald
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }

  if (d.effectiveStatus === "SITE_VISIT" || d.record?.status === "SITE_VISIT") {
    return {
      type: "SITE_VISIT",
      label: "Site Visit",
      color: "#0D9488", // Teal
      badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
    };
  }

  if (d.effectiveStatus === "HOLIDAY") {
    return {
      type: "HOLIDAY",
      label: "Holiday",
      color: "#EC4899", // Rose
      badgeClass: "bg-pink-50 text-pink-800 border-pink-200",
    };
  }

  if (
    d.effectiveStatus === "UNPAID_LEAVE" ||
    d.record?.status === "UNPAID_LEAVE"
  ) {
    return {
      type: "UNPAID_LEAVE",
      label: "Unpaid Leave",
      color: "#94A3B8", // Slate
      badgeClass: "bg-slate-100 text-slate-800 border-slate-200",
    };
  }

  return {
    type: "PRESENT",
    label: "Present (Working)",
    color: "#2563EB", // Royal Blue
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
  };
}

export function AttendanceTrendChart({
  resolvedDays,
  monthLabel,
}: AttendanceTrendChartProps) {
  const chartData = useMemo(() => {
    return resolvedDays.map((d) => {
      const meta = getDayBarMeta(d);
      const isPaid = meta.type === "PAID_LEAVE";
      const workedMins = d.record?.total_working_minutes ?? 0;
      // If day has actual recorded hours, use it; if it's an approved paid leave, allocate 8h nominal credit
      const rawHours =
        workedMins > 0
          ? Number((workedMins / 60).toFixed(2))
          : isPaid
            ? 8
            : 0;

      return {
        date: d.date,
        day: d.date.slice(8),
        hours: rawHours,
        status: d.effectiveStatus,
        color: meta.color,
        type: meta.type,
        label: meta.label,
        remarks: d.record?.remarks || d.approvedLeave?.reason || null,
      };
    });
  }, [resolvedDays]);

  const [rangeMode, setRangeMode] = useState<"7d" | "all">("all");

  const displayedData = useMemo(() => {
    if (rangeMode === "7d") {
      return chartData.slice(-7);
    }
    return chartData;
  }, [chartData, rangeMode]);

  return (
    <Card className="border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] rounded-2xl overflow-hidden">
      <CardHeader className="pb-3 border-b border-slate-100/80">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-semibold text-[#172554] tracking-tight">
                Daily Working Hours Trend
              </CardTitle>
              {/* Range Toggle - 7 Days vs Full Month */}
              <div className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setRangeMode("7d")}
                  className={cn(
                    "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all",
                    rangeMode === "7d"
                      ? "bg-white text-slate-900 shadow-2xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  7 Days
                </button>
                <button
                  type="button"
                  onClick={() => setRangeMode("all")}
                  className={cn(
                    "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all",
                    rangeMode === "all"
                      ? "bg-white text-slate-900 shadow-2xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  Month
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {rangeMode === "7d" ? "Showing recent 7 days" : `Full cycle for ${monthLabel}`} · Color-coded status tracking
            </p>
          </div>

          {/* Color-coded Legend */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-800 font-medium text-[10px] sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
              Present
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 border border-purple-200/80 text-purple-800 font-medium text-[10px] sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
              Paid Leave
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200/80 text-cyan-800 font-medium text-[10px] sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#06B6D4]" />
              Short / Early
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 font-medium text-[10px] sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              Half Day
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-teal-800 font-medium text-[10px] sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
              Site Visit
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 font-medium text-[10px] sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              WFH
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={displayedData}
              margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#F1F5F9"
                vertical={false}
              />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 10, fill: "#64748B" }}
                interval={rangeMode === "all" ? 1 : 0}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
                unit="h"
                domain={[0, "auto"]}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const item = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs p-3 shadow-lg text-xs space-y-1 z-50">
                      <p className="font-bold text-slate-900">
                        {formatISTDateLabel(item.date)}
                      </p>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-semibold text-slate-800">
                          {item.label}
                        </span>
                      </div>
                      <p className="font-mono text-slate-600">
                        Duration:{" "}
                        <span className="font-bold text-slate-900">
                          {item.hours} hrs
                        </span>
                      </p>
                      {item.remarks && (
                        <p className="text-[11px] text-slate-500 italic max-w-xs truncate pt-1 border-t border-slate-100">
                          Note: {item.remarks}
                        </p>
                      )}
                    </div>
                  );
                }}
              />
              <Bar dataKey="hours" radius={[5, 5, 0, 0]} maxBarSize={22}>
                {displayedData.map((entry, index) => (
                  <Cell
                    key={`cell-${entry.date}-${index}`}
                    fill={entry.color}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

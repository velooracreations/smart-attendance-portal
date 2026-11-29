"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyResolvedDay } from "@/lib/calculations/monthly-engine";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AttendanceTrendChartProps {
  resolvedDays: DailyResolvedDay[];
  monthLabel: string;
}

export function AttendanceTrendChart({
  resolvedDays,
  monthLabel,
}: AttendanceTrendChartProps) {
  const chartData = resolvedDays.map((d) => ({
    day: d.date.slice(8),
    hours: d.record ? Number((d.record.total_working_minutes / 60).toFixed(2)) : 0,
    status: d.effectiveStatus,
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold text-[#172554]">
          Daily Working Hours Trend — {monthLabel}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
                unit="h"
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  border: "1px solid #E2E8F0",
                  fontSize: "12px",
                }}
                formatter={(value) => [`${value ?? 0} hrs`, "Worked"]}
                labelFormatter={(label) => `Day ${label}`}
              />
              <Bar dataKey="hours" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

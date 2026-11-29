"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Palmtree, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import {
  createHolidayAction,
  deleteHolidayAction,
} from "@/lib/actions/holiday-actions";
import { holidaySchema } from "@/lib/validations/schemas";
import { formatISTDateLabel, getISTDayName } from "@/lib/calculations/ist-time";
import type { HolidayRecord } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
import { Badge } from "@/components/ui/badge";

type HolidayFormValues = z.infer<typeof holidaySchema>;

interface HolidaysClientProps {
  todayIST: string;
  holidays: HolidayRecord[];
  isAdmin: boolean;
  allowPersonalHolidays: boolean;
}

export function HolidaysClient({
  todayIST,
  holidays,
  isAdmin,
  allowPersonalHolidays,
}: HolidaysClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<HolidayFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(holidaySchema) as any,
    defaultValues: {
      holidayName: "",
      holidayDate: todayIST,
      holidayType: isAdmin ? "COMPANY" : "PERSONAL",
      description: "",
      isOrgWide: isAdmin,
    },
  });

  const holidayType = watch("holidayType");
  const isOrgWide = watch("isOrgWide");
  const canCreate = isAdmin || allowPersonalHolidays;

  const onSubmit = async (values: HolidayFormValues) => {
    const res = await createHolidayAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Holiday saved.");
    reset();
    setShowForm(false);
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    const res = await deleteHolidayAction(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Holiday removed.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Holiday Calendar</h1>
          <p className="text-sm text-slate-600">
            Holidays are excluded from scheduled working days without double-counting.
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowForm((s) => !s)}>
            <Plus className="h-4 w-4" />
            {showForm
              ? "Close Form"
              : isAdmin
              ? "Add Organization / Personal Holiday"
              : "Add Personal Holiday"}
          </Button>
        )}
      </div>

      {showForm && canCreate && (
        <Card className="border-sky-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#172554]">
              <Palmtree className="h-5 w-5 text-sky-600" /> Record Holiday
            </CardTitle>
            <CardDescription>
              {isAdmin
                ? "Add organization-wide or personal holidays."
                : "Record a personal holiday for your calendar."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="holidayName">Holiday Name</Label>
                  <Input
                    id="holidayName"
                    placeholder="e.g., Diwali, Regional Holiday"
                    {...register("holidayName")}
                  />
                  {errors.holidayName && (
                    <p className="text-xs text-[#DC2626]">
                      {errors.holidayName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="holidayDate">Date</Label>
                  <Input id="holidayDate" type="date" {...register("holidayDate")} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="holidayType">Holiday Type</Label>
                  <Select
                    value={holidayType}
                    onValueChange={(v) =>
                      setValue("holidayType", v as HolidayFormValues["holidayType"])
                    }
                    disabled={!isAdmin}
                  >
                    <SelectTrigger id="holidayType" aria-label="Holiday Type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {isAdmin && (
                        <>
                          <SelectItem value="NATIONAL">National Holiday</SelectItem>
                          <SelectItem value="PUBLIC">Public Holiday</SelectItem>
                          <SelectItem value="FESTIVAL">Festival Holiday</SelectItem>
                          <SelectItem value="COMPANY">Company Holiday</SelectItem>
                        </>
                      )}
                      <SelectItem value="PERSONAL">Personal Holiday</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-3">
                  <Switch
                    checked={isOrgWide}
                    onCheckedChange={(checked) => setValue("isOrgWide", checked)}
                    id="isOrgWide"
                  />
                  <Label htmlFor="isOrgWide">
                    Apply to all employees (Organization-wide holiday)
                  </Label>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea
                  id="description"
                  placeholder="Optional holiday details"
                  {...register("description")}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Holiday
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-[#172554]">Upcoming & Recorded Holidays</CardTitle>
        </CardHeader>
        <CardContent>
          {holidays.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
              No holidays configured yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {holidays.map((h) => {
                const canDelete = isAdmin || !h.is_org_wide;
                return (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={h.is_org_wide ? "sky" : "purple"}>
                          {h.holiday_type}
                        </Badge>
                        <span className="text-xs font-medium text-slate-500">
                          {h.is_org_wide ? "Organization" : "Personal"}
                        </span>
                      </div>
                      <h3 className="font-semibold text-slate-900">{h.holiday_name}</h3>
                      <p className="text-xs font-medium text-[#2563EB]">
                        {formatISTDateLabel(h.holiday_date)} ·{" "}
                        {getISTDayName(h.holiday_date)}
                      </p>
                      {h.description && (
                        <p className="text-xs text-slate-600">{h.description}</p>
                      )}
                    </div>

                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="self-end text-slate-500 hover:text-[#DC2626]"
                        onClick={() => handleDelete(h.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

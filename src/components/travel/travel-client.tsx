"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Calculator,
  Loader2,
  PenSquare,
  Plus,
  Route,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import {
  deleteTravelRecordAction,
  saveTravelRecordAction,
} from "@/lib/actions/travel-actions";
import { travelRecordSchema } from "@/lib/validations/schemas";
import { formatISTDateLabel } from "@/lib/calculations/ist-time";
import type { SiteVisit, TravelMode, TravelRecord } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { GoogleMapPreview } from "@/components/shared/google-map-preview";

type TravelFormValues = z.infer<typeof travelRecordSchema>;

interface TravelClientProps {
  todayIST: string;
  travels: TravelRecord[];
  siteVisits: SiteVisit[];
}

export function TravelClient({
  todayIST,
  travels,
  siteVisits,
}: TravelClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [calculatingDist, setCalculatingDist] = useState(false);
  const [selectedMapTravel, setSelectedMapTravel] = useState<TravelRecord | null>(
    travels[0] ?? null
  );

  // Filters
  const [dateFilter, setDateFilter] = useState("");
  const [destFilter, setDestFilter] = useState("");
  const [modeFilter, setModeFilter] = useState<string>("ALL");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TravelFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(travelRecordSchema) as any,
    defaultValues: {
      travelDate: todayIST,
      startingLocation: "",
      destination: "",
      travelPurpose: "",
      travelMode: "FOUR_WHEELER",
      departureTime: "09:00",
      arrivalTime: "10:30",
      distanceKm: 0,
      distanceSource: "MANUAL",
      clientCompanyName: "",
      siteVisitId: "",
      remarks: "",
    },
  });

  const travelMode = watch("travelMode");
  const siteVisitId = watch("siteVisitId") || "";
  const originVal = watch("startingLocation");
  const destVal = watch("destination");

  const filteredTravels = useMemo(() => {
    return travels.filter((t) => {
      if (dateFilter && t.travel_date !== dateFilter) return false;
      if (
        destFilter &&
        !`${t.destination} ${t.starting_location} ${t.client_company_name ?? ""}`
          .toLowerCase()
          .includes(destFilter.toLowerCase())
      ) {
        return false;
      }
      if (modeFilter !== "ALL" && t.travel_mode !== modeFilter) return false;
      return true;
    });
  }, [travels, dateFilter, destFilter, modeFilter]);

  const totalFilteredDistance = useMemo(
    () =>
      Number(
        filteredTravels
          .reduce((acc, t) => acc + Number(t.distance_km || 0), 0)
          .toFixed(2)
      ),
    [filteredTravels]
  );

  const handleCalculateMapsDistance = async () => {
    if (!originVal || !destVal) {
      toast.error("Enter both starting location and destination first.");
      return;
    }
    setCalculatingDist(true);
    try {
      const resp = await fetch("/api/maps/distance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin: originVal, destination: destVal }),
      });
      const data = await resp.json();
      if (data.available && typeof data.distanceKm === "number") {
        setValue("distanceKm", data.distanceKm);
        setValue("distanceSource", "GOOGLE_MAPS");
        toast.success(
          `Estimated distance: ${data.distanceKm} km (${data.durationText ?? ""})`
        );
      } else {
        toast.info(data.error || "Please enter distance manually.");
      }
    } catch {
      toast.error("Could not reach distance service. Enter distance manually.");
    } finally {
      setCalculatingDist(false);
    }
  };

  const openEdit = (tr: TravelRecord) => {
    setEditingId(tr.id);
    reset({
      travelDate: tr.travel_date,
      startingLocation: tr.starting_location,
      destination: tr.destination,
      travelPurpose: tr.travel_purpose,
      travelMode: tr.travel_mode,
      departureTime: tr.departure_time?.slice(0, 5) || "",
      arrivalTime: tr.arrival_time?.slice(0, 5) || "",
      distanceKm: Number(tr.distance_km),
      distanceSource: tr.distance_source,
      clientCompanyName: tr.client_company_name || "",
      siteVisitId: tr.site_visit_id || "",
      remarks: tr.remarks || "",
    });
    setShowForm(true);
  };

  const onSubmit = async (values: TravelFormValues) => {
    const res = await saveTravelRecordAction(values, editingId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(editingId ? "Travel record updated." : "Travel record saved.");
    setEditingId(null);
    reset();
    setShowForm(false);
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    const res = await deleteTravelRecordAction(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Travel record deleted.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Travel History</h1>
          <p className="text-sm text-slate-600">
            Log daily business trips, link site visits, inspect routes on Google Maps,
            and track distance (KM).
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingId(null);
            reset({
              travelDate: todayIST,
              startingLocation: "",
              destination: "",
              travelPurpose: "",
              travelMode: "FOUR_WHEELER",
              departureTime: "09:00",
              arrivalTime: "10:30",
              distanceKm: 0,
              distanceSource: "MANUAL",
              clientCompanyName: "",
              siteVisitId: "",
              remarks: "",
            });
            setShowForm((s) => !s);
          }}
        >
          <Plus className="h-4 w-4" /> {showForm ? "Close Form" : "Add Travel Record"}
        </Button>
      </div>

      {showForm && (
        <Card className="border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#172554]">
              <Route className="h-5 w-5 text-[#2563EB]" />
              {editingId ? "Edit Travel Record" : "New Travel Entry"}
            </CardTitle>
            <CardDescription>
              Distance is manually editable and optionally auto-calculated via Google Maps.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="travelDate">Travel Date</Label>
                  <Input id="travelDate" type="date" {...register("travelDate")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="travelMode">Travel Mode</Label>
                  <Select
                    value={travelMode}
                    onValueChange={(v) => setValue("travelMode", v as TravelMode)}
                  >
                    <SelectTrigger id="travelMode" aria-label="Travel Mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TWO_WHEELER">Two Wheeler</SelectItem>
                      <SelectItem value="FOUR_WHEELER">Four Wheeler</SelectItem>
                      <SelectItem value="PUBLIC_TRANSPORT">Public Transport</SelectItem>
                      <SelectItem value="TRAIN">Train</SelectItem>
                      <SelectItem value="BUS">Bus</SelectItem>
                      <SelectItem value="FLIGHT">Flight</SelectItem>
                      <SelectItem value="OTHER">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="relatedSiteVisit">Related Site Visit (Optional)</Label>
                  <Select
                    value={siteVisitId || "NONE"}
                    onValueChange={(v) =>
                      setValue("siteVisitId", v === "NONE" ? "" : v)
                    }
                  >
                    <SelectTrigger id="relatedSiteVisit" aria-label="Related Site Visit">
                      <SelectValue placeholder="Link a site visit" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">None</SelectItem>
                      {siteVisits.map((sv) => (
                        <SelectItem key={sv.id} value={sv.id}>
                          {sv.visit_date} · {sv.company_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="startingLocation">Starting Location</Label>
                  <Input
                    id="startingLocation"
                    placeholder="Andheri East, Mumbai"
                    {...register("startingLocation")}
                  />
                  {errors.startingLocation && (
                    <p className="text-xs text-[#DC2626]">
                      {errors.startingLocation.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="destination">Destination</Label>
                  <Input
                    id="destination"
                    placeholder="MIDC Chakan, Pune"
                    {...register("destination")}
                  />
                  {errors.destination && (
                    <p className="text-xs text-[#DC2626]">
                      {errors.destination.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="departureTime">Departure Time</Label>
                  <Input id="departureTime" type="time" {...register("departureTime")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="arrivalTime">Arrival Time</Label>
                  <Input id="arrivalTime" type="time" {...register("arrivalTime")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="distanceKm">Distance (KM)</Label>
                  <Input
                    id="distanceKm"
                    type="number"
                    step="0.1"
                    min="0"
                    {...register("distanceKm")}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCalculateMapsDistance}
                  disabled={calculatingDist}
                >
                  {calculatingDist ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Calculator className="h-4 w-4 text-[#2563EB]" />
                  )}
                  Estimate via Maps
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="travelPurpose">Travel Purpose</Label>
                  <Input
                    id="travelPurpose"
                    placeholder="Client implementation & review"
                    {...register("travelPurpose")}
                  />
                  {errors.travelPurpose && (
                    <p className="text-xs text-[#DC2626]">
                      {errors.travelPurpose.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="clientCompanyName">Client / Company Name</Label>
                  <Input
                    id="clientCompanyName"
                    placeholder="Optional client name"
                    {...register("clientCompanyName")}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="remarks">Travel Remarks</Label>
                <Textarea
                  id="remarks"
                  placeholder="Toll / route / vehicle notes"
                  {...register("remarks")}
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
                  {editingId ? "Update Travel Record" : "Save Travel Record"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filters + Distance Summary */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="space-y-1">
            <Label htmlFor="filterDate" className="text-xs">Filter by Date</Label>
            <Input
              id="filterDate"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="filterDest" className="text-xs">Search Destination / Client</Label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
              <Input
                id="filterDest"
                value={destFilter}
                onChange={(e) => setDestFilter(e.target.value)}
                placeholder="City or client..."
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="filterMode" className="text-xs">Travel Mode</Label>
            <Select value={modeFilter} onValueChange={setModeFilter}>
              <SelectTrigger id="filterMode" aria-label="Filter by Travel Mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Modes</SelectItem>
                <SelectItem value="TWO_WHEELER">Two Wheeler</SelectItem>
                <SelectItem value="FOUR_WHEELER">Four Wheeler</SelectItem>
                <SelectItem value="PUBLIC_TRANSPORT">Public Transport</SelectItem>
                <SelectItem value="TRAIN">Train</SelectItem>
                <SelectItem value="BUS">Bus</SelectItem>
                <SelectItem value="FLIGHT">Flight</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-medium text-[#172554]">Total Distance</span>
            <span className="text-lg font-bold text-[#2563EB]">
              {totalFilteredDistance} km
            </span>
          </div>
        </CardContent>
      </Card>

      {selectedMapTravel && (
        <GoogleMapPreview
          query={`${selectedMapTravel.starting_location} to ${selectedMapTravel.destination}`}
          origin={selectedMapTravel.starting_location}
          destination={selectedMapTravel.destination}
          title="Selected Travel Route"
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-[#172554]">Travel Log ({filteredTravels.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredTravels.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
              No travel records match your filters.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTravels.map((tr) => (
                <div
                  key={tr.id}
                  onClick={() => setSelectedMapTravel(tr)}
                  className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#2563EB] transition-colors cursor-pointer bg-white"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {tr.starting_location} → {tr.destination}
                      </span>
                      <Badge variant="royal">
                        {tr.travel_mode.replaceAll("_", " ")}
                      </Badge>
                      <Badge variant="outline">{tr.distance_km} km</Badge>
                    </div>
                    <p className="text-xs text-slate-600">
                      {formatISTDateLabel(tr.travel_date)} · {tr.travel_purpose}
                      {tr.client_company_name ? ` · ${tr.client_company_name}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 self-end sm:self-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(tr);
                      }}
                    >
                      <PenSquare className="h-4 w-4" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Delete travel record"
                      className="text-slate-500 hover:text-[#DC2626]"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(tr.id);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

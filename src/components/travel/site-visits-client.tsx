"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import {
  createSiteVisitAction,
  deleteSiteVisitAction,
} from "@/lib/actions/travel-actions";
import { siteVisitSchema } from "@/lib/validations/schemas";
import { formatISTDateLabel, formatISTTime } from "@/lib/calculations/ist-time";
import { formatMinutesToHours } from "@/lib/utils";
import type { SiteVisit } from "@/types/portal";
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
import { FileUpload } from "@/components/shared/file-upload";
import { DocumentViewerLink } from "@/components/shared/document-viewer-link";
import { GoogleMapPreview } from "@/components/shared/google-map-preview";

type SiteVisitFormValues = z.infer<typeof siteVisitSchema>;

interface SiteVisitsClientProps {
  userId: string;
  todayIST: string;
  visits: SiteVisit[];
}

export function SiteVisitsClient({
  userId,
  todayIST,
  visits,
}: SiteVisitsClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SiteVisitFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(siteVisitSchema) as any,
    defaultValues: {
      visitDate: todayIST,
      clientName: "",
      companyName: "",
      siteLocation: "",
      address: "",
      contactPerson: "",
      contactNumber: "",
      visitPurpose: "",
      checkInTime: "10:00",
      checkOutTime: "13:00",
      visitStatus: "COMPLETED",
      remarks: "",
      attachmentPaths: [],
    },
  });

  const visitStatus = watch("visitStatus");
  const attachments = watch("attachmentPaths");

  const captureBrowserLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue("latitude", Number(pos.coords.latitude.toFixed(6)));
        setValue("longitude", Number(pos.coords.longitude.toFixed(6)));
        toast.success("GPS coordinates captured.");
      },
      () => toast.error("Could not fetch GPS coordinates. Enter address manually.")
    );
  };

  const onSubmit = async (values: SiteVisitFormValues) => {
    const res = await createSiteVisitAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Site visit recorded and linked to attendance.");
    reset();
    setShowForm(false);
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    const res = await deleteSiteVisitAction(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Site visit removed.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Site Visit Management</h1>
          <p className="text-sm text-slate-600">
            Record multiple client site visits per day with GPS, photos, and automatic
            attendance linkage (never double-counted).
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)}>
          <Plus className="h-4 w-4" />
          {showForm ? "Close Form" : "Add Site Visit"}
        </Button>
      </div>

      {showForm && (
        <Card className="border-teal-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#172554]">
              <MapPin className="h-5 w-5 text-teal-600" /> Log Client Site Visit
            </CardTitle>
            <CardDescription>
              Use GPS or manual address entry if Google Maps is unavailable.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="visitDate">Visit Date</Label>
                  <Input id="visitDate" type="date" {...register("visitDate")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="clientName">Client Name</Label>
                  <Input
                    id="clientName"
                    placeholder="Rajesh Verma"
                    {...register("clientName")}
                  />
                  {errors.clientName && (
                    <p className="text-xs text-[#DC2626]">
                      {errors.clientName.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="companyName">Company Name</Label>
                  <Input
                    id="companyName"
                    placeholder="Apex Infra Pvt Ltd"
                    {...register("companyName")}
                  />
                  {errors.companyName && (
                    <p className="text-xs text-[#DC2626]">
                      {errors.companyName.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="siteLocation">Site Location / City</Label>
                  <Input
                    id="siteLocation"
                    placeholder="BKC, Mumbai"
                    {...register("siteLocation")}
                  />
                  {errors.siteLocation && (
                    <p className="text-xs text-[#DC2626]">
                      {errors.siteLocation.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="address">Full Site Address</Label>
                  <Input
                    id="address"
                    placeholder="Plot C-42, Bandra Kurla Complex, Mumbai 400051"
                    {...register("address")}
                  />
                  {errors.address && (
                    <p className="text-xs text-[#DC2626]">{errors.address.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="latitude">Latitude (Optional)</Label>
                  <Input
                    id="latitude"
                    type="number"
                    step="any"
                    placeholder="19.0653"
                    {...register("latitude")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="longitude">Longitude (Optional)</Label>
                  <Input
                    id="longitude"
                    type="number"
                    step="any"
                    placeholder="72.8682"
                    {...register("longitude")}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={captureBrowserLocation}
                  >
                    <MapPin className="h-4 w-4 text-[#2563EB]" />
                    Capture Current GPS Coordinates
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="contactPerson">Contact Person</Label>
                  <Input
                    id="contactPerson"
                    placeholder="Site Engineer"
                    {...register("contactPerson")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contactNumber">Contact Number</Label>
                  <Input
                    id="contactNumber"
                    placeholder="+91 98XXXXXXXX"
                    {...register("contactNumber")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="visitStatus">Visit Status</Label>
                  <Select
                    value={visitStatus}
                    onValueChange={(v) =>
                      setValue(
                        "visitStatus",
                        v as SiteVisitFormValues["visitStatus"]
                      )
                    }
                  >
                    <SelectTrigger id="visitStatus" aria-label="Visit Status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PLANNED">Planned</SelectItem>
                      <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                      <SelectItem value="CANCELLED">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-1">
                  <Label htmlFor="checkInTime">Visit Check-In (IST)</Label>
                  <Input id="checkInTime" type="time" {...register("checkInTime")} />
                </div>
                <div className="space-y-1.5 sm:col-span-1">
                  <Label htmlFor="checkOutTime">Visit Check-Out (IST)</Label>
                  <Input id="checkOutTime" type="time" {...register("checkOutTime")} />
                </div>
                <div className="space-y-1.5 sm:col-span-1">
                  <Label htmlFor="visitPurpose">Visit Purpose</Label>
                  <Input
                    id="visitPurpose"
                    placeholder="Installation audit / Client demo"
                    {...register("visitPurpose")}
                  />
                  {errors.visitPurpose && (
                    <p className="text-xs text-[#DC2626]">
                      {errors.visitPurpose.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="remarks">Remarks</Label>
                <Textarea
                  id="remarks"
                  placeholder="Summary of meeting, follow-up items..."
                  {...register("remarks")}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Site Photograph / Attachment</Label>
                <FileUpload
                  userId={userId}
                  folder="site-visits"
                  value={attachments[0] ?? null}
                  onUploaded={(path) =>
                    setValue("attachmentPaths", path ? [path] : [])
                  }
                  label="Upload Site Photo / Doc"
                  allowCamera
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
                  Save Site Visit
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {visits.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-slate-500">
            No site visits logged yet. Click &ldquo;Add Site Visit&rdquo; to document a
            client visit.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {visits.map((sv) => (
            <Card key={sv.id} className="overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="teal">{sv.visit_status}</Badge>
                      <span className="text-xs font-medium text-slate-500">
                        {formatISTDateLabel(sv.visit_date)}
                      </span>
                    </div>
                    <CardTitle className="text-lg text-[#172554] mt-1.5 flex items-center gap-2">
                      <Building className="h-4 w-4 text-teal-600" />
                      {sv.company_name}
                    </CardTitle>
                    <CardDescription>
                      Client: {sv.client_name} · {sv.site_location}
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-slate-400 hover:text-[#DC2626]"
                    onClick={() => handleDelete(sv.id)}
                    aria-label="Delete site visit"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p className="text-slate-700">
                  <strong>Purpose:</strong> {sv.visit_purpose}
                </p>
                <p className="text-slate-600">
                  <strong>Address:</strong> {sv.address}
                </p>
                <div className="flex flex-wrap gap-4 text-slate-600">
                  <span>
                    <strong>Time:</strong> {formatISTTime(sv.check_in_at)} –{" "}
                    {formatISTTime(sv.check_out_at)} (
                    {formatMinutesToHours(sv.visit_duration_minutes)})
                  </span>
                  {sv.contact_person && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {sv.contact_person}{" "}
                      {sv.contact_number ? `(${sv.contact_number})` : ""}
                    </span>
                  )}
                </div>

                {sv.attachment_paths && sv.attachment_paths.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {sv.attachment_paths.map((p, idx) => (
                      <DocumentViewerLink
                        key={p}
                        path={p}
                        label={`Site Photo / Doc ${idx + 1}`}
                      />
                    ))}
                  </div>
                )}

                <GoogleMapPreview
                  query={`${sv.site_location}, ${sv.address}`}
                  latitude={sv.latitude}
                  longitude={sv.longitude}
                  title={`Site visit map for ${sv.company_name}`}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

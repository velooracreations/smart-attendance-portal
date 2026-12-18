"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Loader2, Save, User } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { updateProfileAction } from "@/lib/actions/profile-actions";
import { profileUpdateSchema } from "@/lib/validations/schemas";
import type { Profile } from "@/types/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type ProfileFormValues = z.infer<typeof profileUpdateSchema>;

export function ProfileClient({ profile }: { profile: Profile }) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      fullName: profile.full_name,
      department: profile.department || "",
      designation: profile.designation || "",
      phone: profile.phone || "",
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    const res = await updateProfileAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Profile updated.");
    router.refresh();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172554]">My Profile</h1>
        <p className="text-sm text-slate-600">
          Manage your personal details. Role and Employee ID are managed by your
          administrator.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#172554] text-white font-bold">
              <User className="h-6 w-6" />
            </div>
            <div>
              <CardTitle>{profile.full_name}</CardTitle>
              <CardDescription>{profile.email}</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{profile.employee_id || "No ID"}</Badge>
            <Badge variant={profile.role === "ADMIN" ? "navy" : "royal"}>
              {profile.role}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full Name</Label>
              <Input id="fullName" {...register("fullName")} />
              {errors.fullName && (
                <p className="text-xs text-[#DC2626]">{errors.fullName.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  placeholder="Field Operations / Engineering"
                  {...register("department")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="designation">Designation</Label>
                <Input
                  id="designation"
                  placeholder="Senior Field Engineer"
                  {...register("designation")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" placeholder="+91 98XXXXXXXX" {...register("phone")} />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Profile Changes
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/settings#password">
                  <KeyRound className="h-4 w-4 text-[#2563EB]" />
                  Change Password in Settings
                </Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

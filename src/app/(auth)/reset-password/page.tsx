"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { resetPasswordSchema } from "@/lib/validations/schemas";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type ResetValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionValid, setSessionValid] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  useEffect(() => {
    let active = true;

    async function verifyRecoverySession() {
      if (!isSupabaseConfigured()) {
        if (active) {
          setLinkError("Supabase is not configured.");
          setCheckingSession(false);
        }
        return;
      }

      const supabase = createClient();
      const url = new URL(window.location.href);
      const search = url.searchParams;
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));

      const errDesc =
        search.get("error_description") ||
        hashParams.get("error_description") ||
        search.get("error") ||
        hashParams.get("error");

      if (errDesc) {
        if (active) {
          setLinkError(
            "This password reset link is invalid or has expired. Please request a new one."
          );
          setCheckingSession(false);
        }
        return;
      }

      const tokenHash = search.get("token_hash");
      const type = search.get("type") as EmailOtpType | null;
      const code = search.get("code");
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");

      if (tokenHash && type) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
        if (error && active) {
          setLinkError("This password reset link has expired. Please request a new one.");
          setCheckingSession(false);
          return;
        }
      } else if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error && active) {
          setLinkError(
            "This reset link has expired or was opened in a different browser. Please request a new link."
          );
          setCheckingSession(false);
          return;
        }
      } else if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error && active) {
          setLinkError("This password reset link has expired. Please request a new one.");
          setCheckingSession(false);
          return;
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (active) {
        if (session) {
          setSessionValid(true);
        } else {
          setLinkError(
            "Your recovery session is missing or expired. Please request a fresh password reset link."
          );
        }
        setCheckingSession(false);
      }
    }

    verifyRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  const onSubmit = async (values: ResetValues) => {
    if (!isSupabaseConfigured()) {
      toast.error("Supabase is not configured.");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: values.password });
    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Password updated successfully.");
    router.push("/dashboard");
  };

  if (checkingSession) {
    return (
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="py-12 flex flex-col items-center justify-center gap-3 text-slate-600">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          <p className="text-sm font-medium">Verifying password reset link...</p>
        </CardContent>
      </Card>
    );
  }

  if (!sessionValid || linkError) {
    return (
      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle as="h1" className="text-2xl font-bold text-[#172554]">
            Reset Link Expired
          </CardTitle>
          <CardDescription>
            We could not verify your password recovery session.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">
              {linkError ||
                "This password reset link is invalid or has expired. Please request a new one."}
            </p>
          </div>
          <Button asChild className="w-full h-11">
            <Link href="/forgot-password">Request New Reset Link</Link>
          </Button>
        </CardContent>
        <CardFooter className="justify-center border-t border-slate-100 pt-4">
          <Link href="/login" className="text-sm font-semibold text-[#2563EB] hover:underline">
            Back to Sign In
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle as="h1" className="text-2xl font-bold text-[#172554]">Set new password</CardTitle>
        <CardDescription>Choose a strong password for your portal account.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="password">New Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Min 8 chars, 1 uppercase, 1 number"
                className="pr-10"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-[#DC2626]">{errors.password.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirm ? "text" : "password"}
                placeholder="Re-enter new password"
                className="pr-10"
                {...register("confirmPassword")}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label={showConfirm ? "Hide password" : "Show password"}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-[#DC2626]">{errors.confirmPassword.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full h-11" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            Update Password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

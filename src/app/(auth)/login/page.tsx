"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Building2, Loader2, LogIn, User } from "lucide-react";
import { toast } from "sonner";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { loginSchema } from "@/lib/validations/schemas";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type LoginFormValues = z.infer<typeof loginSchema>;

function sanitizeNextPath(raw: string | null): string {
  if (!raw) return "/dashboard";
  if (
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    !raw.startsWith("/\\") &&
    !/[\x00-\x1f\x7f]/.test(raw)
  ) {
    return raw;
  }
  return "/dashboard";
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setupRequired =
    searchParams.get("setup") === "required" || !isSupabaseConfigured();
  const errorParam = searchParams.get("error");
  const initialTab =
    searchParams.get("tab") === "organization" ? "organization" : "personal";
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  const [activeTab, setActiveTab] = useState<"personal" | "organization">(
    initialTab
  );
  const [oauthLoading, setOauthLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    if (!isSupabaseConfigured()) {
      toast.error("Configure Supabase environment variables in .env.local first.");
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    if (data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("account_type, is_active")
        .eq("id", data.user.id)
        .single();

      if (profile && !profile.is_active) {
        await supabase.auth.signOut();
        toast.error(
          "Your account has been deactivated. Contact your administrator."
        );
        return;
      }

      if (
        activeTab === "organization" &&
        profile?.account_type !== "ORGANIZATION"
      ) {
        await supabase.auth.signOut();
        toast.error(
          "This account is registered for Personal Use. Please sign in on the Personal Use tab."
        );
        return;
      }

      if (
        activeTab === "personal" &&
        profile?.account_type === "ORGANIZATION"
      ) {
        await supabase.auth.signOut();
        toast.error(
          "This is an Organization account. Please sign in on the Organization tab."
        );
        return;
      }
    }

    toast.success("Signed in successfully");
    router.push(nextPath);
    router.refresh();
  };

  const handleGoogleLogin = async () => {
    if (activeTab !== "personal") return;
    if (!isSupabaseConfigured()) {
      toast.error("Configure Supabase environment variables in .env.local first.");
      return;
    }
    setOauthLoading(true);
    const supabase = createClient();
    // Always use the configured app URL (env var) so OAuth works from any origin
    // (localhost, Vercel preview, production). Falls back to current origin only
    // as a last resort so local dev without .env.local still functions.
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
      window.location.origin;
    const redirectTo = `${appUrl}/auth/callback?next=${encodeURIComponent(
      nextPath
    )}`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          access_type: "online",
          prompt: "select_account",
        },
        scopes: "email profile",
      },
    });

    if (error) {
      setOauthLoading(false);
      toast.error(error.message);
    }
  };

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="space-y-1">
        <CardTitle as="h1" className="text-2xl font-bold text-[#172554]">
          Sign in
        </CardTitle>
        <CardDescription>
          Select Personal Use or Organization Sign In to access your workspace.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "personal" | "organization")}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="personal" className="gap-1.5 text-xs sm:text-sm">
              <User className="h-3.5 w-3.5" /> Personal Use
            </TabsTrigger>
            <TabsTrigger
              value="organization"
              className="gap-1.5 text-xs sm:text-sm"
            >
              <Building2 className="h-3.5 w-3.5" /> Organization
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {setupRequired && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">Supabase Configuration Needed</p>
              <p className="mt-0.5 text-amber-800">
                Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                <code className="font-mono">.env.local</code>.
              </p>
            </div>
          </div>
        )}

        {errorParam === "account_deactivated" && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            Your account has been deactivated by an administrator. Contact HR/Admin to
            restore access.
          </div>
        )}

        {errorParam === "org_no_google" && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            Google sign-in is disabled for Organization accounts. Please sign in with
            your organization email and password below.
          </div>
        )}

        {errorParam === "auth_callback_failed" && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            Authentication link expired or invalid. Please sign in again.
          </div>
        )}

        {/* Personal Mode: Google OAuth + Email Login */}
        {activeTab === "personal" && (
          <>
            <Button
              type="button"
              variant="outline"
              className="w-full h-11 font-medium"
              onClick={handleGoogleLogin}
              disabled={oauthLoading || isSubmitting}
            >
              {oauthLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              )}
              Continue with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-slate-600">or with email</span>
              </div>
            </div>
          </>
        )}

        {/* Organization Mode Banner (No Google Login, No Personal Signup) */}
        {activeTab === "organization" && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <strong>Organization Portal:</strong> Sign in with the work email and
            password issued by your Organization Administrator.
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">
              {activeTab === "organization" ? "Work Email" : "Email Address"}
            </Label>
            <Input
              id="email"
              type="email"
              placeholder={
                activeTab === "organization"
                  ? "name@velooracreations.in"
                  : "name@example.com"
              }
              autoComplete="email"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-[#DC2626]">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-[#DC2626]">{errors.password.message}</p>
            )}
          </div>

          <Button
            type="submit"
            variant={activeTab === "organization" ? "navy" : "default"}
            className="w-full h-11"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            {activeTab === "organization"
              ? "Sign In to Organization"
              : "Sign In (Personal)"}
          </Button>
        </form>
      </CardContent>

      {activeTab === "personal" ? (
        <CardFooter className="justify-center border-t border-slate-100 pt-4">
          <p className="text-sm text-slate-600">
            New user?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#2563EB] hover:underline"
            >
              Create a personal account
            </Link>
          </p>
        </CardFooter>
      ) : (
        <CardFooter className="justify-center border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-600 text-center">
            Organization employees are registered by an Administrator only.
          </p>
        </CardFooter>
      )}
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-600">Loading...</div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}

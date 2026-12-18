import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

function sanitizeRedirectPath(raw: string | null): string {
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

function getRequestOrigin(request: Request): string {
  const { origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";

  if (forwardedHost && process.env.NODE_ENV !== "development") {
    return `${forwardedProto}://${forwardedHost}`;
  }

  return origin;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestOrigin = getRequestOrigin(request);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const authError = searchParams.get("error");
  const authErrorCode = searchParams.get("error_code");
  const safeNext = sanitizeRedirectPath(searchParams.get("next"));

  if (!isServerSupabaseConfigured()) {
    return NextResponse.redirect(`${requestOrigin}/login?setup=required`);
  }

  if (authError || authErrorCode) {
    if (safeNext === "/reset-password" || authErrorCode === "otp_expired") {
      return NextResponse.redirect(
        `${requestOrigin}/forgot-password?error=link_expired`
      );
    }
    return NextResponse.redirect(
      `${requestOrigin}/login?error=auth_callback_failed`
    );
  }

  const supabase = await createClient();

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (!error && data.user) {
      const target = type === "recovery" ? "/reset-password" : safeNext;
      return NextResponse.redirect(`${requestOrigin}${target}`);
    }
    if (type === "recovery" || safeNext === "/reset-password") {
      return NextResponse.redirect(
        `${requestOrigin}/forgot-password?error=link_expired`
      );
    }
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const provider = data.user.app_metadata?.provider;
      const { data: profile } = await supabase
        .from("profiles")
        .select("account_type")
        .eq("id", data.user.id)
        .maybeSingle();

      // Organization accounts must use email & password on the Organization tab (no Google sign-in)
      if (provider === "google" && profile?.account_type === "ORGANIZATION") {
        await supabase.auth.signOut();
        return NextResponse.redirect(
          `${requestOrigin}/login?tab=organization&error=org_no_google`
        );
      }

      return NextResponse.redirect(`${requestOrigin}${safeNext}`);
    }

    if (safeNext === "/reset-password") {
      return NextResponse.redirect(
        `${requestOrigin}/forgot-password?error=link_expired`
      );
    }
  }

  if (safeNext === "/reset-password") {
    return NextResponse.redirect(
      `${requestOrigin}/forgot-password?error=link_expired`
    );
  }

  return NextResponse.redirect(`${requestOrigin}/login?error=auth_callback_failed`);
}

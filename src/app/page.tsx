import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MapPin,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { createClient, isServerSupabaseConfigured } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (params.error_code === "otp_expired" || params.error === "access_denied") {
    redirect("/forgot-password?error=link_expired");
  }
  if (typeof params.code === "string" || typeof params.token_hash === "string") {
    const qs = new URLSearchParams();
    for (const [key, val] of Object.entries(params)) {
      if (typeof val === "string") qs.set(key, val);
    }
    redirect(`/auth/callback?${qs.toString()}`);
  }

  if (isServerSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect("/dashboard");
      }
    } catch {
      // Ignore unconfigured or offline session check on landing page
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#0F172A] to-[#2563EB] text-white font-black text-sm shadow-xs">
              V
            </div>
            <div>
              <span className="font-extrabold text-[#0F172A] text-base tracking-tight block leading-none">
                Veloora HR Portal
              </span>
              <span className="text-[11px] text-[#2563EB] font-semibold">
                Veloora Creations
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Button variant="ghost" asChild className="hidden sm:inline-flex">
              <Link href="/login">Sign In</Link>
            </Button>
            <Button asChild>
              <Link href="/register">
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="bg-white border-b border-slate-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-[#2563EB]">
                <Clock className="h-3.5 w-3.5" />
                Built for India Standard Time (Asia/Kolkata)
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#0F172A] leading-[1.12]">
                Veloora HR Portal: Smart Attendance &amp; Workforce Management in IST.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                Welcome to <strong>Veloora HR Portal</strong> by <strong>Veloora Creations</strong>. Track daily working hours, manage personal and organization attendance, leaves, site visits, and automated reports in India Standard Time.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button size="lg" asChild>
                  <Link href="/register">
                    Start Personal Tracker <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/login">Sign In (Personal / Organization)</Link>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Supabase RLS Isolation
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Google OAuth & Email Auth
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Mobile-First Field Ready
                </span>
              </div>
            </div>

            {/* Preview Summary Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Monthly Engine Snapshot
                    </p>
                    <p className="text-lg font-bold text-[#172554] mt-0.5">
                      Automated IST Calculation
                    </p>
                  </div>
                  <span className="rounded-full bg-green-50 border border-green-200 px-2.5 py-1 text-xs font-semibold text-[#16A34A]">
                    96.2% Attendance
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                    <p className="text-xs text-slate-500">Scheduled Days</p>
                    <p className="text-xl font-bold text-slate-900 mt-1">25</p>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                    <p className="text-xs text-slate-500">Working Hours</p>
                    <p className="text-xl font-bold text-slate-900 mt-1">194.5h</p>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                    <p className="text-xs text-slate-500">Site Visits</p>
                    <p className="text-xl font-bold text-teal-700 mt-1">8 Visits</p>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                    <p className="text-xs text-slate-500">Travel Distance</p>
                    <p className="text-xl font-bold text-[#2563EB] mt-1">412 km</p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#172554] text-white p-4 text-xs space-y-1">
                  <p className="font-semibold text-blue-200">Transparent Formula</p>
                  <p className="font-mono text-[11px] text-white/90">
                    (Present Units + Approved Paid Leave) / Scheduled Working Days × 100
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Two Modes Section */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-2">
          <div className="grid md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-blue-200 bg-white p-6 shadow-xs space-y-2">
              <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                Personal Use Mode
              </span>
              <h2 className="text-xl font-bold text-[#172554]">
                Open Registration for Personal Tracking
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Anyone can sign up with email or Google to manage their own attendance,
                custom work timings, personal leaves, holidays, site visits, travel logs,
                and expenses without waiting for manager approval.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#172554] text-white p-6 shadow-xs space-y-2">
              <span className="inline-flex items-center rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs font-semibold text-blue-200 border border-blue-400/30">
                Organization Mode
              </span>
              <h2 className="text-xl font-bold text-white">
                Admin-Registered Team & Approvals
              </h2>
              <p className="text-sm text-blue-100/85 leading-relaxed">
                Only Organization Admins can register and activate employee accounts,
                configure company timings and policies, approve leaves/expenses, and
                export consolidated monthly reports.
              </p>
            </div>
          </div>
        </section>

        {/* Core Modules Section */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#172554]">
              Complete Workforce & Field Travel Suite
            </h2>
            <p className="text-slate-600 mt-2 text-sm sm:text-base">
              Every module persists cleanly in PostgreSQL with strict role-based isolation
              between employees and administrators.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Clock,
                title: "Daily Attendance & Split Shifts",
                desc: "One-tap IST check-in/check-out, multiple sessions per day, late arrival & early departure tracking.",
              },
              {
                icon: CalendarDays,
                title: "Interactive Monthly Calendar",
                desc: "Color-coded status badges for Present, Half Day, Leaves, Holidays, Weekly Offs, Site Visits, and WFH.",
              },
              {
                icon: MapPin,
                title: "Client Site Visits & GPS",
                desc: "Document client contacts, site addresses, Google Maps pins, camera photos, and link directly to attendance.",
              },
              {
                icon: Receipt,
                title: "Travel Logs & Expense Approvals",
                desc: "Track distance by mode, upload receipt photos, and manage approval workflows for Fuel, Food & Toll.",
              },
              {
                icon: FileSpreadsheet,
                title: "PDF & 6-Sheet Excel Exports",
                desc: "Download formatted individual and consolidated monthly reports with transparent unit breakdowns.",
              },
              {
                icon: ShieldCheck,
                title: "Admin Governance & Audit Logs",
                desc: "Configure office timings, grace periods, holidays, approve leaves/expenses, and review audit trails.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-slate-900 text-base">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© 2026 Veloora HR Portal (Veloora Creations) — Asia/Kolkata (IST)</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-slate-900">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-slate-900">
              Terms
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-slate-900">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

import Link from "next/link";
import { Clock, ShieldCheck, MapPin, FileSpreadsheet } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F8FAFC]">
      {/* Left Brand Panel */}
      <aside className="hidden lg:flex flex-col justify-between bg-[#172554] text-white p-10 xl:p-14">
        <div>
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-black text-lg shadow-xs">
              V
            </div>
            <div>
              <p className="font-bold text-base leading-tight tracking-tight">Veloora HR Portal</p>
              <p className="text-xs text-blue-200">Veloora Creations</p>
            </div>
          </Link>
        </div>

        <div className="space-y-8 max-w-md">
          <div className="space-y-3">
            <span className="inline-flex items-center rounded-full bg-blue-500/20 px-3 py-1 text-xs font-medium text-blue-200 border border-blue-400/30">
              Asia/Kolkata (IST) Standard
            </span>
            <p className="text-3xl font-bold tracking-tight leading-tight">
              Unified attendance, field travel & monthly payroll precision.
            </p>
            <p className="text-sm text-blue-100/80 leading-relaxed">
              Built with row-level security, split-shift tracking, site visit logging,
              expense approvals, and automated PDF & Excel reporting.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 text-sm">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">IST-Accurate Check-in & Split Shifts</p>
                <p className="text-xs text-blue-200/80">
                  Automatic late arrival, early departure, and half-day calculations.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Site Visits, Travel Logs & Expenses</p>
                <p className="text-xs text-blue-200/80">
                  Google Maps integration with receipt uploads and approval workflows.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="h-5 w-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">One-Click PDF & 6-Sheet Excel Exports</p>
                <p className="text-xs text-blue-200/80">
                  Transparent attendance percentage and physical presence metrics.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-blue-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Role-Based Supabase RLS Isolation</p>
                <p className="text-xs text-blue-200/80">
                  Private employee records enforced directly at the PostgreSQL layer.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-blue-200/70">
          © 2026 Veloora HR Portal (Veloora Creations)
        </p>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex flex-col justify-center items-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center justify-center gap-2.5 mb-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#0F172A] to-[#2563EB] text-white font-black text-sm shadow-xs">
              V
            </div>
            <span className="font-extrabold text-slate-900 text-base">
              Veloora HR Portal
            </span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | Veloora HR Portal",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
        <div className="border-b border-slate-200 pb-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#172554]">Privacy Policy</h1>
            <p className="text-xs text-slate-500 mt-0.5">Veloora HR Portal · Veloora Creations</p>
          </div>
          <Link href="/" className="text-sm font-medium text-[#2563EB] hover:underline">
            Back to Portal
          </Link>
        </div>

        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>
            <strong>Veloora HR Portal</strong> (operated by <strong>Veloora Creations</strong> on{" "}
            <span className="font-mono">hr.velooracreations.in</span>) collects only the
            information needed to provide attendance tracking, leave management, site
            visit logging, travel history, and expense reporting.
          </p>
          <h2 className="text-base font-semibold text-slate-900">1. Data We Collect</h2>
          <p>
            When you register or sign in using Email or Google OAuth, we store your name,
            email address, optional profile details, attendance timestamps (IST), leave
            requests, site visit records, travel distances, and uploaded receipts.
          </p>
          <h2 className="text-base font-semibold text-slate-900">2. Data Isolation &amp; Security</h2>
          <p>
            All records are stored in PostgreSQL with Row Level Security (RLS). Personal
            Mode users can access only their own data. Organization Mode data is
            accessible only to the record owner and authorized Organization Administrators.
          </p>
          <h2 className="text-base font-semibold text-slate-900">3. Contact</h2>
          <p>
            For account deletion or privacy inquiries, contact{" "}
            <a
              href="mailto:velooracreations@gmail.com"
              className="text-[#2563EB] hover:underline"
            >
              velooracreations@gmail.com
            </a>
            .
          </p>
        </div>
      </div>
    </main>
  );
}

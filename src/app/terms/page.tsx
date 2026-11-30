import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service | Veloora HR Portal",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
        <div className="border-b border-slate-200 pb-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#172554]">Terms of Service</h1>
            <p className="text-xs text-slate-500 mt-0.5">Veloora HR Portal · Veloora Creations</p>
          </div>
          <Link href="/" className="text-sm font-medium text-[#2563EB] hover:underline">
            Back to Portal
          </Link>
        </div>

        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>
            By accessing or using the <strong>Veloora HR Portal</strong> operated by{" "}
            <strong>Veloora Creations</strong> on{" "}
            <span className="font-mono">hr.velooracreations.in</span>, you agree to use the
            platform lawfully for personal time tracking or authorized organizational
            workforce management.
          </p>
          <h2 className="text-base font-semibold text-slate-900">1. Account Modes</h2>
          <p>
            Personal Mode accounts are self-registered and self-managed. Organization Mode
            accounts are provisioned and governed by your Organization Administrator.
          </p>
          <h2 className="text-base font-semibold text-slate-900">2. Accurate Records</h2>
          <p>
            Users are responsible for the accuracy of submitted attendance logs, site visit
            records, travel distances, and expense receipts.
          </p>
          <h2 className="text-base font-semibold text-slate-900">3. Support</h2>
          <p>
            Questions regarding portal access can be directed to{" "}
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

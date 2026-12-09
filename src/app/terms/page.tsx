import Link from "next/link";
import { PayPingLogo } from "@/components/layout/logo";

export const metadata = {
  title: "Terms of Service",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <PayPingLogo href="/" />
          <Link
            href="/login"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            Back to login
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Terms of Service
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Last updated: December 2026
          </p>
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600">
            <p>
              PayPing provides invoice tracking, payment logging, payment
              promise tracking, and automated email follow-ups. PayPing is not
              an accounting ledger, tax filing service, or payment processor.
            </p>
            <p>
              You are responsible for ensuring the accuracy of client email
              addresses, invoice balances, and payment instructions sent through
              your workspace reminders.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

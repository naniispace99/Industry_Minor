import Link from "next/link";
import { PayPingLogo } from "@/components/layout/logo";

export const metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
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
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Last updated: December 2026
          </p>
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600">
            <p>
              PayPing stores workspace, client, invoice, payment, and reminder
              communication records strictly to operate your accounts receivable
              follow-up workflows.
            </p>
            <p>
              All workspace records are isolated per tenant using PostgreSQL Row
              Level Security. Email reminders are sent only to client addresses
              configured in your workspace via our transactional email provider.
            </p>
            <p>
              You can export or permanently delete your account and workspace
              data from your account settings at any time.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

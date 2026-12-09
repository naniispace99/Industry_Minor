import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PayPingLogo } from "@/components/layout/logo";

const FEATURES = [
  {
    icon: CalendarClock,
    title: "Automated polite follow-ups",
    description:
      "Send scheduled email reminders before, on, and after invoice due dates without sounding pushy.",
  },
  {
    icon: CheckCircle2,
    title: "Payment promise tracking",
    description:
      "Log when a client commits to paying on Friday, and get alerted automatically if the date passes.",
  },
  {
    icon: CreditCard,
    title: "Partial & full payment ledger",
    description:
      "Record bank transfers, UPI, or card payments against invoices with exact minor-unit accuracy.",
  },
  {
    icon: Users,
    title: "Client communication timeline",
    description:
      "Keep every reminder, delivery status, promise, and internal note organized per invoice and client.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <PayPingLogo href="/" />
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">Start free</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-slate-200 bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
              <BellRing className="h-3.5 w-3.5" />
              Built for freelancers &amp; 2–15 person agencies
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
              Stop chasing clients.
              <br />
              Start getting paid.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              PayPing is the lightweight accounts receivable workspace that tracks
              unpaid invoices, automates polite email reminders, and monitors
              client payment promises alongside your existing accounting tool.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/signup">
                  Create your workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto"
              >
                <Link href="/login">Sign in to dashboard</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                Everything you need to close receivables faster
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Understand your cash-in pipeline in five minutes—without bloated
                general-ledger accounting software.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white py-14">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Workspace-isolated data security
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Every invoice, payment, and client note is protected with
                  PostgreSQL Row Level Security and idempotent email delivery.
                </p>
              </div>
            </div>
            <Button asChild>
              <Link href="/signup">Get started free</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>&copy; {new Date().getFullYear()} PayPing. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-slate-900">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-slate-900">
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

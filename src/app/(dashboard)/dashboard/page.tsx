import Link from "next/link";
import {
  AlertCircle,
  Bell,
  CalendarCheck2,
  Clock,
  CreditCard,
  FilePlus2,
  FileText,
  IndianRupee,
  Plus,
} from "lucide-react";
import { requireWorkspaceContext } from "@/lib/permissions/workspace";
import { formatMinorCurrency } from "@/lib/calculations/currency";
import { getDashboardData } from "@/services/dashboard/dashboard-service";
import type { SupportedCurrency } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  InvoiceStatusBadge,
  PromiseStatusBadge,
} from "@/components/layout/status-badge";
import { EmptyState } from "@/components/layout/empty-state";
import { MonthlyReceivablesChart } from "@/components/dashboard/monthly-receivables-chart";

export const metadata = {
  title: "Dashboard",
};

function formatBuckets(
  buckets: Partial<Record<SupportedCurrency, number>>,
  fallbackCurrency: SupportedCurrency
): string {
  const entries = Object.entries(buckets).filter(([, v]) => (v ?? 0) > 0);
  if (entries.length === 0) {
    return formatMinorCurrency(0, fallbackCurrency);
  }
  return entries
    .map(([curr, val]) =>
      formatMinorCurrency(val ?? 0, curr as SupportedCurrency)
    )
    .join(" · ");
}

export default async function DashboardPage() {
  const ctx = await requireWorkspaceContext();
  const data = await getDashboardData({
    workspaceId: ctx.workspace.id,
    timezone: ctx.workspace.timezone,
    primaryCurrency: ctx.workspace.currency,
  });

  const isOnboardingPending = !ctx.profile.onboarding_completed_at;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Real-time receivables and follow-up summary for{" "}
            {ctx.workspace.name}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button asChild variant="outline" size="sm">
            <Link href="/clients">Manage clients</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/invoices/new">
              <Plus className="h-4 w-4" />
              Add invoice
            </Link>
          </Button>
        </div>
      </div>

      {isOnboardingPending && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-indigo-950">
              Finish configuring your workspace defaults
            </p>
            <p className="text-xs text-indigo-800">
              Set your business email, default currency, timezone, and automated
              reminder schedule.
            </p>
          </div>
          <Button asChild size="sm">
            <Link href="/onboarding">Complete setup</Link>
          </Button>
        </div>
      )}

      {/* 6 Core Dashboard Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Outstanding
            </CardTitle>
            <IndianRupee className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-2xl font-semibold text-slate-900">
              {formatBuckets(data.outstandingByCurrency, data.primaryCurrency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across all unpaid &amp; partially paid invoices
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Overdue
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-2xl font-semibold text-red-600">
              {formatBuckets(data.overdueByCurrency, data.primaryCurrency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {data.overdueInvoices.length} overdue invoice
              {data.overdueInvoices.length === 1 ? "" : "s"} needing attention
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Unpaid Invoices
            </CardTitle>
            <FileText className="h-4 w-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-2xl font-semibold text-slate-900">
              {data.unpaidCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Open invoices awaiting full settlement
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Follow-ups Scheduled Today
            </CardTitle>
            <Bell className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-2xl font-semibold text-slate-900">
              {data.todayRemindersCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {data.upcomingReminders.length} upcoming in queue
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Payments Received This Month
            </CardTitle>
            <CreditCard className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-2xl font-semibold text-emerald-700">
              {formatBuckets(
                data.receivedThisMonthByCurrency,
                data.primaryCurrency
              )}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Recorded during {data.todayDate.slice(0, 7)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Promised Payments
            </CardTitle>
            <CalendarCheck2 className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-2xl font-semibold text-slate-900">
              {formatBuckets(data.promisedByCurrency, data.primaryCurrency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {data.activePromisesCount} active ·{" "}
              <span
                className={
                  data.missedPromisesCount > 0 ? "font-medium text-red-600" : ""
                }
              >
                {data.missedPromisesCount} missed
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {data.totalInvoicesCount === 0 ? (
        <EmptyState
          icon={FilePlus2}
          title="Add your first invoice to start tracking receivables"
          description="Create a client and add an unpaid invoice. PayPing will calculate overdue balances, schedule polite reminders, and track promised payment dates."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link href="/invoices/new">
                  <Plus className="h-4 w-4" />
                  Add your first invoice
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/clients">Add a client</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <MonthlyReceivablesChart
            buckets={data.monthlyChart}
            currency={data.primaryCurrency}
          />

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Recent Invoices Table */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Recent Invoices</CardTitle>
                <Link
                  href="/invoices"
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  View all
                </Link>
              </CardHeader>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Issue Date</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentInvoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell>
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          {inv.invoice_number}
                        </Link>
                      </TableCell>
                      <TableCell className="text-slate-700">
                        {inv.client.name}
                      </TableCell>
                      <TableCell className="tabular-nums text-slate-500">
                        {inv.issue_date}
                      </TableCell>
                      <TableCell className="tabular-nums text-slate-700">
                        {inv.due_date}
                      </TableCell>
                      <TableCell className="tabular-nums font-medium text-slate-900">
                        {formatMinorCurrency(inv.total_minor, inv.currency)}
                      </TableCell>
                      <TableCell>
                        <InvoiceStatusBadge status={inv.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="text-xs font-medium text-slate-600 hover:text-indigo-600"
                        >
                          Open
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>

            {/* Right Column: Overdue, Upcoming Reminders, Promised Payments */}
            <div className="space-y-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle>Overdue Invoices</CardTitle>
                  <AlertCircle className="h-4 w-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  {data.overdueInvoices.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No overdue invoices right now.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {data.overdueInvoices.map((inv) => (
                        <li
                          key={inv.id}
                          className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/invoices/${inv.id}`}
                              className="block truncate text-sm font-medium text-slate-900 hover:text-indigo-600"
                            >
                              {inv.invoice_number} · {inv.client.name}
                            </Link>
                            <p className="text-xs text-red-600">
                              Due {inv.due_date}
                            </p>
                          </div>
                          <span className="tabular-nums shrink-0 text-sm font-semibold text-slate-900">
                            {formatMinorCurrency(
                              inv.outstanding_minor,
                              inv.currency
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle>Upcoming Reminders</CardTitle>
                  <Link
                    href="/reminders"
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Queue
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.upcomingReminders.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No reminders currently scheduled.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {data.upcomingReminders.map((rem) => (
                        <li
                          key={rem.id}
                          className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {rem.invoice?.invoice_number ?? "Invoice"} ·{" "}
                              {rem.invoice?.client.name ?? "Client"}
                            </p>
                            <p className="text-xs capitalize text-slate-500">
                              {rem.reminder_type.replaceAll("_", " ")}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs text-slate-500">
                            {new Date(rem.scheduled_at).toLocaleDateString(
                              "en-US",
                              { month: "short", day: "numeric" }
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle>Promised Payments</CardTitle>
                  <Clock className="h-4 w-4 text-amber-500" />
                </CardHeader>
                <CardContent>
                  {data.activePromises.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No pending payment commitments logged.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {data.activePromises.map((prom) => (
                        <li
                          key={prom.id}
                          className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/invoices/${prom.invoice_id}`}
                              className="block truncate text-sm font-medium text-slate-900 hover:text-indigo-600"
                            >
                              {prom.invoice?.invoice_number} ·{" "}
                              {prom.invoice?.client.name}
                            </Link>
                            <p className="text-xs text-slate-500">
                              Promised {prom.promised_date}
                            </p>
                          </div>
                          <PromiseStatusBadge status={prom.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

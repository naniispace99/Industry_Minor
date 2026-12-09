import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  calculateOutstandingMinor,
  deriveInvoiceStatus,
  derivePromiseStatus,
  getLocalDateString,
} from "@/lib/calculations/invoice-status";
import type {
  Invoice,
  Payment,
  PaymentPromise,
  ReminderJob,
  SupportedCurrency,
} from "@/types/database";

export interface DashboardInvoiceItem extends Invoice {
  client: { id: string; name: string; company_name: string | null };
  outstanding_minor: number;
}

export interface DashboardReminderItem extends ReminderJob {
  invoice: {
    id: string;
    invoice_number: string;
    currency: SupportedCurrency;
    total_minor: number;
    amount_paid_minor: number;
    client: { id: string; name: string };
  } | null;
}

export interface DashboardPromiseItem extends PaymentPromise {
  invoice: {
    id: string;
    invoice_number: string;
    currency: SupportedCurrency;
    client: { id: string; name: string };
  } | null;
}

export interface MonthlyChartBucket {
  monthKey: string; // YYYY-MM
  label: string; // e.g. "Jul"
  invoicedMinor: number;
  collectedMinor: number;
}

export interface DashboardData {
  todayDate: string;
  primaryCurrency: SupportedCurrency;
  outstandingByCurrency: Partial<Record<SupportedCurrency, number>>;
  overdueByCurrency: Partial<Record<SupportedCurrency, number>>;
  receivedThisMonthByCurrency: Partial<Record<SupportedCurrency, number>>;
  promisedByCurrency: Partial<Record<SupportedCurrency, number>>;
  unpaidCount: number;
  todayRemindersCount: number;
  activePromisesCount: number;
  missedPromisesCount: number;
  totalInvoicesCount: number;
  recentInvoices: DashboardInvoiceItem[];
  overdueInvoices: DashboardInvoiceItem[];
  upcomingReminders: DashboardReminderItem[];
  activePromises: DashboardPromiseItem[];
  monthlyChart: MonthlyChartBucket[];
}

function buildLast6Months(todayDate: string): MonthlyChartBucket[] {
  const [y, m] = todayDate.split("-").map(Number);
  const buckets: MonthlyChartBucket[] = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    const monthKey = dt.toISOString().slice(0, 7);
    const label = dt.toLocaleDateString("en-US", {
      month: "short",
      timeZone: "UTC",
    });
    buckets.push({
      monthKey,
      label,
      invoicedMinor: 0,
      collectedMinor: 0,
    });
  }
  return buckets;
}

export async function getDashboardData(params: {
  workspaceId: string;
  timezone: string;
  primaryCurrency: SupportedCurrency;
}): Promise<DashboardData> {
  const supabase = await createServerSupabaseClient();
  const todayDate = getLocalDateString(params.timezone);
  const currentMonthPrefix = todayDate.slice(0, 7);

  const [
    { data: invoicesRaw, error: invErr },
    { data: paymentsRaw, error: payErr },
    { data: remindersRaw, error: remErr },
    { data: promisesRaw, error: promErr },
  ] = await Promise.all([
    supabase
      .from("invoices")
      .select("*, client:clients(id, name, company_name)")
      .eq("workspace_id", params.workspaceId)
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("payments")
      .select("*")
      .eq("workspace_id", params.workspaceId)
      .order("payment_date", { ascending: false }),
    supabase
      .from("reminder_jobs")
      .select(
        "*, invoice:invoices(id, invoice_number, currency, total_minor, amount_paid_minor, client:clients(id, name))"
      )
      .eq("workspace_id", params.workspaceId)
      .eq("status", "scheduled")
      .order("scheduled_at", { ascending: true })
      .limit(20),
    supabase
      .from("payment_promises")
      .select(
        "*, invoice:invoices(id, invoice_number, currency, status, total_minor, amount_paid_minor, client:clients(id, name))"
      )
      .eq("workspace_id", params.workspaceId)
      .in("status", ["pending", "missed"])
      .order("promised_date", { ascending: true }),
  ]);

  if (invErr) throw invErr;
  if (payErr) throw payErr;
  if (remErr) throw remErr;
  if (promErr) throw promErr;

  const invoices = ((invoicesRaw ?? []) as unknown as DashboardInvoiceItem[]).map(
    (inv) => ({
      ...inv,
      status: deriveInvoiceStatus({
        currentStatus: inv.status,
        totalMinor: inv.total_minor,
        amountPaidMinor: inv.amount_paid_minor,
        dueDate: inv.due_date,
        todayDate,
      }),
      outstanding_minor: calculateOutstandingMinor(
        inv.total_minor,
        inv.amount_paid_minor
      ),
    })
  );

  const payments = (paymentsRaw ?? []) as Payment[];
  const reminders = (remindersRaw ?? []) as unknown as DashboardReminderItem[];
  const promises = (promisesRaw ?? []) as unknown as (DashboardPromiseItem & {
    invoice: {
      id: string;
      invoice_number: string;
      currency: SupportedCurrency;
      status: Invoice["status"];
      total_minor: number;
      amount_paid_minor: number;
      client: { id: string; name: string };
    } | null;
  })[];

  const outstandingByCurrency: Partial<Record<SupportedCurrency, number>> = {};
  const overdueByCurrency: Partial<Record<SupportedCurrency, number>> = {};
  const receivedThisMonthByCurrency: Partial<Record<SupportedCurrency, number>> = {};
  const promisedByCurrency: Partial<Record<SupportedCurrency, number>> = {};

  let unpaidCount = 0;
  const overdueInvoices: DashboardInvoiceItem[] = [];

  const monthlyChart = buildLast6Months(todayDate);
  const chartMap = new Map(monthlyChart.map((b) => [b.monthKey, b]));

  for (const inv of invoices) {
    if (inv.status !== "cancelled" && inv.status !== "draft") {
      if (inv.currency === params.primaryCurrency) {
        const bucket = chartMap.get(inv.issue_date.slice(0, 7));
        if (bucket) {
          bucket.invoicedMinor += inv.total_minor;
        }
      }
    }

    if (
      inv.status === "unpaid" ||
      inv.status === "partially_paid" ||
      inv.status === "overdue"
    ) {
      unpaidCount += 1;
      outstandingByCurrency[inv.currency] =
        (outstandingByCurrency[inv.currency] ?? 0) + inv.outstanding_minor;

      if (inv.status === "overdue") {
        overdueByCurrency[inv.currency] =
          (overdueByCurrency[inv.currency] ?? 0) + inv.outstanding_minor;
        overdueInvoices.push(inv);
      }
    }
  }

  overdueInvoices.sort((a, b) => a.due_date.localeCompare(b.due_date));

  for (const payment of payments) {
    if (payment.payment_date.startsWith(currentMonthPrefix)) {
      receivedThisMonthByCurrency[payment.currency] =
        (receivedThisMonthByCurrency[payment.currency] ?? 0) +
        payment.amount_minor;
    }

    if (payment.currency === params.primaryCurrency) {
      const bucket = chartMap.get(payment.payment_date.slice(0, 7));
      if (bucket) {
        bucket.collectedMinor += payment.amount_minor;
      }
    }
  }

  let todayRemindersCount = 0;
  for (const rem of reminders) {
    const remLocalDate = getLocalDateString(
      params.timezone,
      new Date(rem.scheduled_at)
    );
    if (remLocalDate === todayDate) {
      todayRemindersCount += 1;
    }
  }

  const normalizedPromises: DashboardPromiseItem[] = [];
  let activePromisesCount = 0;
  let missedPromisesCount = 0;

  for (const prom of promises) {
    if (!prom.invoice) continue;
    const derived = derivePromiseStatus({
      currentStatus: prom.status,
      promisedDate: prom.promised_date,
      todayDate,
      invoiceStatus: prom.invoice.status,
      invoiceAmountPaidMinor: prom.invoice.amount_paid_minor,
      invoiceTotalMinor: prom.invoice.total_minor,
    });

    if (derived === "pending" || derived === "missed") {
      activePromisesCount += 1;
      if (derived === "missed") missedPromisesCount += 1;
      promisedByCurrency[prom.invoice.currency] =
        (promisedByCurrency[prom.invoice.currency] ?? 0) +
        prom.promised_amount_minor;
      normalizedPromises.push({
        ...prom,
        status: derived,
      });
    }
  }

  return {
    todayDate,
    primaryCurrency: params.primaryCurrency,
    outstandingByCurrency,
    overdueByCurrency,
    receivedThisMonthByCurrency,
    promisedByCurrency,
    unpaidCount,
    todayRemindersCount,
    activePromisesCount,
    missedPromisesCount,
    totalInvoicesCount: invoices.length,
    recentInvoices: invoices.slice(0, 8),
    overdueInvoices: overdueInvoices.slice(0, 5),
    upcomingReminders: reminders.slice(0, 5),
    activePromises: normalizedPromises.slice(0, 5),
    monthlyChart,
  };
}

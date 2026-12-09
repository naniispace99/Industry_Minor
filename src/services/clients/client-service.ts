import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  calculateOutstandingMinor,
  deriveInvoiceStatus,
  getLocalDateString,
} from "@/lib/calculations/invoice-status";
import type {
  Client,
  CommunicationEvent,
  Invoice,
  Payment,
  PaymentPromise,
  SupportedCurrency,
} from "@/types/database";

export interface ClientWithSummary extends Client {
  invoiceCount: number;
  outstandingByCurrency: Partial<Record<SupportedCurrency, number>>;
  overdueByCurrency: Partial<Record<SupportedCurrency, number>>;
}

export async function listWorkspaceClients(params: {
  workspaceId: string;
  timezone: string;
  includeArchived?: boolean;
}): Promise<ClientWithSummary[]> {
  const supabase = await createServerSupabaseClient();
  const today = getLocalDateString(params.timezone);

  let clientQuery = supabase
    .from("clients")
    .select("*")
    .eq("workspace_id", params.workspaceId)
    .order("created_at", { ascending: false });

  if (!params.includeArchived) {
    clientQuery = clientQuery.is("archived_at", null);
  }

  const [{ data: clients, error: clientsErr }, { data: invoices, error: invErr }] =
    await Promise.all([
      clientQuery,
      supabase
        .from("invoices")
        .select("*")
        .eq("workspace_id", params.workspaceId)
        .is("archived_at", null),
    ]);

  if (clientsErr) throw clientsErr;
  if (invErr) throw invErr;

  const clientList = (clients ?? []) as Client[];
  const invoiceList = (invoices ?? []) as Invoice[];

  const grouped = new Map<
    string,
    {
      count: number;
      outstanding: Partial<Record<SupportedCurrency, number>>;
      overdue: Partial<Record<SupportedCurrency, number>>;
    }
  >();

  for (const inv of invoiceList) {
    const bucket = grouped.get(inv.client_id) ?? {
      count: 0,
      outstanding: {},
      overdue: {},
    };
    bucket.count += 1;

    const effectiveStatus = deriveInvoiceStatus({
      currentStatus: inv.status,
      totalMinor: inv.total_minor,
      amountPaidMinor: inv.amount_paid_minor,
      dueDate: inv.due_date,
      todayDate: today,
    });

    if (
      effectiveStatus !== "paid" &&
      effectiveStatus !== "cancelled" &&
      effectiveStatus !== "draft"
    ) {
      const outstanding = calculateOutstandingMinor(
        inv.total_minor,
        inv.amount_paid_minor
      );
      bucket.outstanding[inv.currency] =
        (bucket.outstanding[inv.currency] ?? 0) + outstanding;

      if (effectiveStatus === "overdue") {
        bucket.overdue[inv.currency] =
          (bucket.overdue[inv.currency] ?? 0) + outstanding;
      }
    }

    grouped.set(inv.client_id, bucket);
  }

  return clientList.map((client) => {
    const summary = grouped.get(client.id);
    return {
      ...client,
      invoiceCount: summary?.count ?? 0,
      outstandingByCurrency: summary?.outstanding ?? {},
      overdueByCurrency: summary?.overdue ?? {},
    };
  });
}

export interface ClientDetailData {
  client: Client;
  invoices: Invoice[];
  payments: (Payment & { invoice_number?: string })[];
  promises: PaymentPromise[];
  events: CommunicationEvent[];
  totalsByCurrency: Record<
    string,
    { invoicedMinor: number; paidMinor: number; outstandingMinor: number; overdueMinor: number }
  >;
}

export async function getClientDetail(params: {
  workspaceId: string;
  clientId: string;
  timezone: string;
}): Promise<ClientDetailData | null> {
  const supabase = await createServerSupabaseClient();
  const today = getLocalDateString(params.timezone);

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("*")
    .eq("id", params.clientId)
    .eq("workspace_id", params.workspaceId)
    .maybeSingle();

  if (clientError) throw clientError;
  if (!client) return null;

  const [{ data: invoices }, { data: events }] = await Promise.all([
    supabase
      .from("invoices")
      .select("*")
      .eq("workspace_id", params.workspaceId)
      .eq("client_id", params.clientId)
      .order("issue_date", { ascending: false }),
    supabase
      .from("communication_events")
      .select("*")
      .eq("workspace_id", params.workspaceId)
      .eq("client_id", params.clientId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const rawInvoices = (invoices ?? []) as Invoice[];
  const normalizedInvoices = rawInvoices.map((inv) => ({
    ...inv,
    status: deriveInvoiceStatus({
      currentStatus: inv.status,
      totalMinor: inv.total_minor,
      amountPaidMinor: inv.amount_paid_minor,
      dueDate: inv.due_date,
      todayDate: today,
    }),
  }));

  const invoiceIds = normalizedInvoices.map((i) => i.id);
  const invoiceNumberMap = new Map(
    normalizedInvoices.map((i) => [i.id, i.invoice_number])
  );

  let payments: (Payment & { invoice_number?: string })[] = [];
  let promises: PaymentPromise[] = [];

  if (invoiceIds.length > 0) {
    const [{ data: paymentRows }, { data: promiseRows }] = await Promise.all([
      supabase
        .from("payments")
        .select("*")
        .eq("workspace_id", params.workspaceId)
        .in("invoice_id", invoiceIds)
        .order("payment_date", { ascending: false }),
      supabase
        .from("payment_promises")
        .select("*")
        .eq("workspace_id", params.workspaceId)
        .in("invoice_id", invoiceIds)
        .order("promised_date", { ascending: true }),
    ]);

    payments = ((paymentRows ?? []) as Payment[]).map((p) => ({
      ...p,
      invoice_number: invoiceNumberMap.get(p.invoice_id),
    }));
    promises = (promiseRows ?? []) as PaymentPromise[];
  }

  const totalsByCurrency: ClientDetailData["totalsByCurrency"] = {};

  for (const inv of normalizedInvoices) {
    if (inv.archived_at || inv.status === "cancelled") continue;

    const bucket = totalsByCurrency[inv.currency] ?? {
      invoicedMinor: 0,
      paidMinor: 0,
      outstandingMinor: 0,
      overdueMinor: 0,
    };

    if (inv.status !== "draft") {
      bucket.invoicedMinor += inv.total_minor;
      bucket.paidMinor += inv.amount_paid_minor;
      const outstanding = calculateOutstandingMinor(
        inv.total_minor,
        inv.amount_paid_minor
      );
      bucket.outstandingMinor += outstanding;
      if (inv.status === "overdue") {
        bucket.overdueMinor += outstanding;
      }
    }

    totalsByCurrency[inv.currency] = bucket;
  }

  return {
    client: client as Client,
    invoices: normalizedInvoices,
    payments,
    promises,
    events: (events ?? []) as CommunicationEvent[],
    totalsByCurrency,
  };
}

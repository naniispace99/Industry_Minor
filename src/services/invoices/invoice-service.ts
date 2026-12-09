import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  calculateOutstandingMinor,
  deriveInvoiceStatus,
  derivePromiseStatus,
  getLocalDateString,
} from "@/lib/calculations/invoice-status";
import type {
  Client,
  CommunicationEvent,
  Invoice,
  Payment,
  PaymentPromise,
  ReminderJob,
} from "@/types/database";

export interface InvoiceWithClient extends Invoice {
  client: Pick<Client, "id" | "name" | "company_name" | "email" | "reminders_paused">;
  outstanding_minor: number;
}

export async function listWorkspaceInvoices(params: {
  workspaceId: string;
  timezone: string;
  includeArchived?: boolean;
}): Promise<InvoiceWithClient[]> {
  const supabase = await createServerSupabaseClient();
  const today = getLocalDateString(params.timezone);

  let query = supabase
    .from("invoices")
    .select(
      "*, client:clients(id, name, company_name, email, reminders_paused)"
    )
    .eq("workspace_id", params.workspaceId)
    .order("created_at", { ascending: false });

  if (!params.includeArchived) {
    query = query.is("archived_at", null);
  }

  const { data, error } = await query;
  if (error) throw error;

  return ((data ?? []) as unknown as InvoiceWithClient[]).map((inv) => ({
    ...inv,
    status: deriveInvoiceStatus({
      currentStatus: inv.status,
      totalMinor: inv.total_minor,
      amountPaidMinor: inv.amount_paid_minor,
      dueDate: inv.due_date,
      todayDate: today,
    }),
    outstanding_minor: calculateOutstandingMinor(
      inv.total_minor,
      inv.amount_paid_minor
    ),
  }));
}

export interface InvoiceDetailData {
  invoice: InvoiceWithClient;
  payments: Payment[];
  promises: PaymentPromise[];
  reminderJobs: ReminderJob[];
  events: CommunicationEvent[];
}

export async function getInvoiceDetail(params: {
  workspaceId: string;
  invoiceId: string;
  timezone: string;
}): Promise<InvoiceDetailData | null> {
  const supabase = await createServerSupabaseClient();
  const today = getLocalDateString(params.timezone);

  const { data: invoice, error } = await supabase
    .from("invoices")
    .select(
      "*, client:clients(id, name, company_name, email, reminders_paused)"
    )
    .eq("id", params.invoiceId)
    .eq("workspace_id", params.workspaceId)
    .maybeSingle();

  if (error) throw error;
  if (!invoice) return null;

  const [
    { data: payments },
    { data: promises },
    { data: reminderJobs },
    { data: events },
  ] = await Promise.all([
    supabase
      .from("payments")
      .select("*")
      .eq("workspace_id", params.workspaceId)
      .eq("invoice_id", params.invoiceId)
      .order("payment_date", { ascending: false }),
    supabase
      .from("payment_promises")
      .select("*")
      .eq("workspace_id", params.workspaceId)
      .eq("invoice_id", params.invoiceId)
      .order("created_at", { ascending: false }),
    supabase
      .from("reminder_jobs")
      .select("*")
      .eq("workspace_id", params.workspaceId)
      .eq("invoice_id", params.invoiceId)
      .order("scheduled_at", { ascending: true }),
    supabase
      .from("communication_events")
      .select("*")
      .eq("workspace_id", params.workspaceId)
      .eq("invoice_id", params.invoiceId)
      .order("created_at", { ascending: false }),
  ]);

  const rawInv = invoice as unknown as InvoiceWithClient;
  const derivedStatus = deriveInvoiceStatus({
    currentStatus: rawInv.status,
    totalMinor: rawInv.total_minor,
    amountPaidMinor: rawInv.amount_paid_minor,
    dueDate: rawInv.due_date,
    todayDate: today,
  });

  const normalizedPromises = ((promises ?? []) as PaymentPromise[]).map((p) => ({
    ...p,
    status: derivePromiseStatus({
      currentStatus: p.status,
      promisedDate: p.promised_date,
      todayDate: today,
      invoiceStatus: derivedStatus,
      invoiceAmountPaidMinor: rawInv.amount_paid_minor,
      invoiceTotalMinor: rawInv.total_minor,
    }),
  }));

  return {
    invoice: {
      ...rawInv,
      status: derivedStatus,
      outstanding_minor: calculateOutstandingMinor(
        rawInv.total_minor,
        rawInv.amount_paid_minor
      ),
    },
    payments: (payments ?? []) as Payment[],
    promises: normalizedPromises,
    reminderJobs: (reminderJobs ?? []) as ReminderJob[],
    events: (events ?? []) as CommunicationEvent[],
  };
}

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  calculateOutstandingMinor,
  deriveInvoiceStatus,
  getLocalDateString,
} from "@/lib/calculations/invoice-status";
import { renderReminderEmail } from "@/lib/email/template";
import { sendViaResend } from "@/lib/email/resend";
import type {
  Client,
  Invoice,
  ReminderJob,
  ReminderSettings,
  Workspace,
} from "@/types/database";

export interface ReminderJobWithDetails extends ReminderJob {
  invoice: {
    id: string;
    invoice_number: string;
    title: string;
    due_date: string;
    currency: Invoice["currency"];
    total_minor: number;
    amount_paid_minor: number;
    status: Invoice["status"];
    client: Pick<Client, "id" | "name" | "email" | "reminders_paused">;
  } | null;
}

export async function processScheduledReminderJob(params: {
  supabase: SupabaseClient;
  jobId: string;
}): Promise<"sent" | "skipped" | "failed"> {
  const { supabase, jobId } = params;

  // Atomically claim the job so concurrent cron runs never process the same job
  const { data: claimed, error: claimError } = await supabase
    .from("reminder_jobs")
    .update({ status: "processing" })
    .eq("id", jobId)
    .eq("status", "scheduled")
    .select("*")
    .maybeSingle();

  if (claimError || !claimed) {
    return "skipped";
  }

  const job = claimed as ReminderJob;

  const [{ data: invoice }, { data: workspace }, { data: settings }] =
    await Promise.all([
      supabase
        .from("invoices")
        .select("*, client:clients(*)")
        .eq("id", job.invoice_id)
        .eq("workspace_id", job.workspace_id)
        .maybeSingle(),
      supabase
        .from("workspaces")
        .select("*")
        .eq("id", job.workspace_id)
        .maybeSingle(),
      supabase
        .from("reminder_settings")
        .select("*")
        .eq("workspace_id", job.workspace_id)
        .maybeSingle(),
    ]);

  const typedWorkspace = workspace as Workspace | null;
  const typedSettings = settings as ReminderSettings | null;
  const typedInvoice = invoice as (Invoice & { client: Client }) | null;

  if (!typedWorkspace || !typedSettings || !typedInvoice || !typedInvoice.client) {
    await supabase
      .from("reminder_jobs")
      .update({
        status: "skipped",
        last_error: "Missing invoice, client, or workspace settings.",
      })
      .eq("id", job.id);
    return "skipped";
  }

  const today = getLocalDateString(typedWorkspace.timezone);
  const derivedStatus = deriveInvoiceStatus({
    currentStatus: typedInvoice.status,
    totalMinor: typedInvoice.total_minor,
    amountPaidMinor: typedInvoice.amount_paid_minor,
    dueDate: typedInvoice.due_date,
    todayDate: today,
  });

  const outstandingMinor = calculateOutstandingMinor(
    typedInvoice.total_minor,
    typedInvoice.amount_paid_minor
  );

  const shouldSkip =
    !typedSettings.enabled ||
    Boolean(typedInvoice.archived_at) ||
    Boolean(typedInvoice.client.archived_at) ||
    typedInvoice.client.reminders_paused ||
    derivedStatus === "paid" ||
    derivedStatus === "cancelled" ||
    derivedStatus === "draft" ||
    outstandingMinor <= 0;

  if (shouldSkip) {
    await supabase
      .from("reminder_jobs")
      .update({
        status: "skipped",
        last_error: "Invoice settled, archived, or reminders paused.",
      })
      .eq("id", job.id);
    return "skipped";
  }

  const rendered = renderReminderEmail(typedSettings.email_template, {
    clientName: typedInvoice.client.name,
    invoiceNumber: typedInvoice.invoice_number,
    outstandingMinor,
    currency: typedInvoice.currency,
    dueDate: typedInvoice.due_date,
    workspaceName: typedWorkspace.name,
    workspaceEmail: typedWorkspace.business_email,
    paymentInstructions: typedWorkspace.payment_instructions,
  });

  const sendRes = await sendViaResend({
    to: typedInvoice.client.email,
    replyTo: typedWorkspace.business_email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    idempotencyKey: job.idempotency_key,
  });

  if (!sendRes.ok) {
    await supabase
      .from("reminder_jobs")
      .update({
        status: "failed",
        attempts: job.attempts + 1,
        last_error: sendRes.error,
      })
      .eq("id", job.id);

    await supabase.from("communication_events").insert({
      workspace_id: job.workspace_id,
      client_id: typedInvoice.client.id,
      invoice_id: typedInvoice.id,
      event_type: "email_failed",
      description: `Automated reminder (${job.reminder_type.replaceAll("_", " ")}) failed: ${sendRes.error}`,
      metadata: { reminder_job_id: job.id, reminder_type: job.reminder_type },
    });

    return "failed";
  }

  await supabase
    .from("reminder_jobs")
    .update({
      status: "sent",
      sent_at: new Date().toISOString(),
      provider_message_id: sendRes.messageId,
      attempts: job.attempts + 1,
      last_error: null,
    })
    .eq("id", job.id);

  await supabase.from("communication_events").insert({
    workspace_id: job.workspace_id,
    client_id: typedInvoice.client.id,
    invoice_id: typedInvoice.id,
    event_type: "email_sent",
    description: `Automated reminder (${job.reminder_type.replaceAll("_", " ")}) sent to ${typedInvoice.client.email}.`,
    metadata: {
      reminder_job_id: job.id,
      provider_message_id: sendRes.messageId,
      reminder_type: job.reminder_type,
    },
  });

  return "sent";
}

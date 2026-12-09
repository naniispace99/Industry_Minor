"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  assertWorkspaceRole,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import {
  reminderSettingsSchema,
  type ReminderSettingsInput,
} from "@/lib/validations/promise";
import {
  calculateOutstandingMinor,
  deriveInvoiceStatus,
  getLocalDateString,
} from "@/lib/calculations/invoice-status";
import { renderReminderEmail } from "@/lib/email/template";
import { sendViaResend } from "@/lib/email/resend";
import { mapDatabaseError } from "@/lib/supabase/errors";
import type {
  Client,
  Invoice,
  ReminderSettings,
} from "@/types/database";

export async function updateReminderSettingsAction(
  input: ReminderSettingsInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(
    ctx.role,
    ["owner", "admin"],
    "update reminder settings"
  );

  const parsed = reminderSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid reminder settings",
    };
  }

  const d = parsed.data;
  const supabase = await createServerSupabaseClient();

  const { error: settingsError } = await supabase
    .from("reminder_settings")
    .update({
      enabled: d.enabled,
      timezone: d.timezone,
      reminder_schedule: d.reminderSchedule,
      email_template: d.emailTemplate,
    })
    .eq("workspace_id", ctx.workspace.id);

  if (settingsError) {
    return {
      ok: false,
      error: mapDatabaseError(
        settingsError,
        "Failed to save reminder settings."
      ),
    };
  }

  const { error: wsError } = await supabase
    .from("workspaces")
    .update({
      payment_instructions: d.paymentInstructions || null,
      timezone: d.timezone,
    })
    .eq("id", ctx.workspace.id);

  if (wsError) {
    return {
      ok: false,
      error: mapDatabaseError(
        wsError,
        "Failed to save payment instructions."
      ),
    };
  }

  revalidatePath("/settings/reminders");
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function sendManualReminderAction(
  invoiceId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(
    ctx.role,
    ["owner", "admin", "member"],
    "send manual reminders"
  );

  const supabase = await createServerSupabaseClient();

  const [{ data: invoice }, { data: settings }] = await Promise.all([
    supabase
      .from("invoices")
      .select("*, client:clients(*)")
      .eq("id", invoiceId)
      .eq("workspace_id", ctx.workspace.id)
      .maybeSingle(),
    supabase
      .from("reminder_settings")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .maybeSingle(),
  ]);

  const typedInvoice = invoice as (Invoice & { client: Client }) | null;
  const typedSettings = settings as ReminderSettings | null;

  if (!typedInvoice || !typedInvoice.client) {
    return { ok: false, error: "Invoice not found in your workspace." };
  }

  const today = getLocalDateString(ctx.workspace.timezone);
  const status = deriveInvoiceStatus({
    currentStatus: typedInvoice.status,
    totalMinor: typedInvoice.total_minor,
    amountPaidMinor: typedInvoice.amount_paid_minor,
    dueDate: typedInvoice.due_date,
    todayDate: today,
  });

  if (status === "paid" || status === "cancelled" || status === "draft") {
    return {
      ok: false,
      error: `Cannot send a reminder for a ${status} invoice.`,
    };
  }

  if (typedInvoice.archived_at) {
    return { ok: false, error: "Cannot send a reminder for an archived invoice." };
  }

  const outstandingMinor = calculateOutstandingMinor(
    typedInvoice.total_minor,
    typedInvoice.amount_paid_minor
  );

  if (outstandingMinor <= 0) {
    return { ok: false, error: "Invoice has no remaining balance." };
  }

  const template = typedSettings?.email_template ?? {
    subject: "Payment reminder: Invoice {{invoice_number}} ({{outstanding_amount}})",
    greeting: "Hi {{client_name}},",
    body: "This is a polite reminder regarding invoice {{invoice_number}} for {{outstanding_amount}}, due on {{due_date}}.",
    closing: "Thank you,\n{{workspace_name}}",
  };

  const rendered = renderReminderEmail(template, {
    clientName: typedInvoice.client.name,
    invoiceNumber: typedInvoice.invoice_number,
    outstandingMinor,
    currency: typedInvoice.currency,
    dueDate: typedInvoice.due_date,
    workspaceName: ctx.workspace.name,
    workspaceEmail: ctx.workspace.business_email ?? ctx.userEmail,
    paymentInstructions: ctx.workspace.payment_instructions,
  });

  const idempotencyKey = `manual:${typedInvoice.id}:${Date.now()}`;
  const { data: jobRow, error: jobErr } = await supabase
    .from("reminder_jobs")
    .insert({
      workspace_id: ctx.workspace.id,
      invoice_id: typedInvoice.id,
      reminder_type: "manual",
      scheduled_at: new Date().toISOString(),
      status: "processing",
      idempotency_key: idempotencyKey,
    })
    .select("id")
    .single();

  if (jobErr || !jobRow) {
    return {
      ok: false,
      error: mapDatabaseError(jobErr, "Unable to queue reminder job."),
    };
  }

  const sendRes = await sendViaResend({
    to: typedInvoice.client.email,
    replyTo: ctx.workspace.business_email ?? ctx.userEmail,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    idempotencyKey,
  });

  if (!sendRes.ok) {
    await supabase
      .from("reminder_jobs")
      .update({
        status: "failed",
        attempts: 1,
        last_error: sendRes.error,
      })
      .eq("id", jobRow.id);

    await supabase.from("communication_events").insert({
      workspace_id: ctx.workspace.id,
      client_id: typedInvoice.client.id,
      invoice_id: typedInvoice.id,
      event_type: "email_failed",
      description: `Manual reminder failed: ${sendRes.error}`,
      metadata: { reminder_job_id: jobRow.id },
    });

    return { ok: false, error: sendRes.error };
  }

  await supabase
    .from("reminder_jobs")
    .update({
      status: "sent",
      sent_at: new Date().toISOString(),
      provider_message_id: sendRes.messageId,
      attempts: 1,
      last_error: null,
    })
    .eq("id", jobRow.id);

  await supabase.from("communication_events").insert({
    workspace_id: ctx.workspace.id,
    client_id: typedInvoice.client.id,
    invoice_id: typedInvoice.id,
    event_type: "manual_reminder",
    description: `Manual payment reminder sent to ${typedInvoice.client.email}.`,
    metadata: {
      reminder_job_id: jobRow.id,
      provider_message_id: sendRes.messageId,
      sent_by: ctx.userId,
    },
  });

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath(`/clients/${typedInvoice.client.id}`);
  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function cancelReminderJobAction(
  jobId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(
    ctx.role,
    ["owner", "admin", "member"],
    "cancel scheduled reminders"
  );

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("reminder_jobs")
    .update({ status: "cancelled" })
    .eq("id", jobId)
    .eq("workspace_id", ctx.workspace.id)
    .eq("status", "scheduled");

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to cancel reminder."),
    };
  }

  revalidatePath("/reminders");
  revalidatePath("/dashboard");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  assertWorkspaceRole,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import {
  invoiceFormSchema,
  type InvoiceFormInput,
} from "@/lib/validations/invoice";
import { parseMajorToMinor } from "@/lib/calculations/currency";
import {
  deriveInvoiceStatus,
  getLocalDateString,
} from "@/lib/calculations/invoice-status";
import { buildPlannedReminderJobs } from "@/lib/calculations/reminder-schedule";
import { mapDatabaseError } from "@/lib/supabase/errors";
import { canCreateInvoice } from "@/services/billing/plan-limits";
import type {
  InvoiceStatus,
  ReminderSettings,
  SupportedCurrency,
} from "@/types/database";

async function syncReminderJobsForInvoice(params: {
  workspaceId: string;
  invoiceId: string;
  dueDate: string;
  status: InvoiceStatus;
  timezone: string;
}) {
  const supabase = await createServerSupabaseClient();

  // Cancel any un-sent scheduled jobs before re-planning
  await supabase
    .from("reminder_jobs")
    .update({ status: "cancelled" })
    .eq("workspace_id", params.workspaceId)
    .eq("invoice_id", params.invoiceId)
    .eq("status", "scheduled");

  if (
    params.status === "draft" ||
    params.status === "paid" ||
    params.status === "cancelled"
  ) {
    return;
  }

  const { data: settings } = await supabase
    .from("reminder_settings")
    .select("*")
    .eq("workspace_id", params.workspaceId)
    .maybeSingle();

  const typedSettings = settings as ReminderSettings | null;
  if (!typedSettings || !typedSettings.enabled) {
    return;
  }

  const planned = buildPlannedReminderJobs({
    invoiceId: params.invoiceId,
    dueDate: params.dueDate,
    invoiceStatus: params.status,
    schedule: typedSettings.reminder_schedule,
    timezone: typedSettings.timezone || params.timezone,
  });

  if (planned.length === 0) return;

  await supabase.from("reminder_jobs").upsert(
    planned.map((job) => ({
      workspace_id: params.workspaceId,
      invoice_id: params.invoiceId,
      reminder_type: job.reminder_type,
      scheduled_at: job.scheduled_at,
      status: "scheduled",
      idempotency_key: job.idempotency_key,
    })),
    { onConflict: "idempotency_key", ignoreDuplicates: true }
  );
}

export async function createInvoiceAction(
  input: InvoiceFormInput
): Promise<{ ok: true; invoiceId: string } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(ctx.role, ["owner", "admin", "member"], "create invoices");

  const parsed = invoiceFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid invoice data",
    };
  }

  const d = parsed.data;
  const currency = d.currency as SupportedCurrency;
  const supabase = await createServerSupabaseClient();

  // Verify client ownership within authenticated workspace
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("id", d.clientId)
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();

  if (!client) {
    return {
      ok: false,
      error: "Selected client was not found in your workspace.",
    };
  }

  // Enforce plan invoice cap
  const { count } = await supabase
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", ctx.workspace.id);

  const planCheck = canCreateInvoice({
    plan: ctx.subscription.plan,
    status: ctx.subscription.status,
    currentInvoiceCount: count ?? 0,
  });
  if (!planCheck.allowed) {
    return { ok: false, error: planCheck.reason! };
  }

  const subtotalMinor = parseMajorToMinor(d.subtotalAmount, currency);
  const taxMinor = parseMajorToMinor(d.taxAmount || "0", currency);
  const totalMinor = subtotalMinor + taxMinor;
  const today = getLocalDateString(ctx.workspace.timezone);

  const initialStatus = deriveInvoiceStatus({
    currentStatus: d.status,
    totalMinor,
    amountPaidMinor: 0,
    dueDate: d.dueDate,
    todayDate: today,
  });

  const { data: created, error } = await supabase
    .from("invoices")
    .insert({
      workspace_id: ctx.workspace.id,
      client_id: d.clientId,
      invoice_number: d.invoiceNumber,
      title: d.title,
      description: d.description || null,
      issue_date: d.issueDate,
      due_date: d.dueDate,
      currency,
      subtotal_minor: subtotalMinor,
      tax_minor: taxMinor,
      total_minor: totalMinor,
      amount_paid_minor: 0,
      notes: d.notes || null,
      status: initialStatus,
    })
    .select("id")
    .single();

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to create invoice."),
    };
  }

  await syncReminderJobsForInvoice({
    workspaceId: ctx.workspace.id,
    invoiceId: created.id,
    dueDate: d.dueDate,
    status: initialStatus,
    timezone: ctx.workspace.timezone,
  });

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  revalidatePath(`/clients/${d.clientId}`);
  revalidatePath("/reminders");
  return { ok: true, invoiceId: created.id };
}

export async function updateInvoiceAction(
  invoiceId: string,
  input: InvoiceFormInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(ctx.role, ["owner", "admin", "member"], "update invoices");

  const parsed = invoiceFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid invoice data",
    };
  }

  const d = parsed.data;
  const currency = d.currency as SupportedCurrency;
  const supabase = await createServerSupabaseClient();

  const { data: existing } = await supabase
    .from("invoices")
    .select("id, amount_paid_minor, status, currency")
    .eq("id", invoiceId)
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Invoice not found in your workspace." };
  }

  if (existing.status === "cancelled") {
    return { ok: false, error: "Cancelled invoices cannot be edited." };
  }

  const subtotalMinor = parseMajorToMinor(d.subtotalAmount, currency);
  const taxMinor = parseMajorToMinor(d.taxAmount || "0", currency);
  const totalMinor = subtotalMinor + taxMinor;

  if (existing.amount_paid_minor > 0 && existing.currency !== currency) {
    return {
      ok: false,
      error: "Cannot change invoice currency after payments are recorded.",
    };
  }

  if (totalMinor < existing.amount_paid_minor) {
    return {
      ok: false,
      error: "Invoice total cannot be less than the amount already paid.",
    };
  }

  const today = getLocalDateString(ctx.workspace.timezone);
  const nextStatus = deriveInvoiceStatus({
    currentStatus: d.status,
    totalMinor,
    amountPaidMinor: existing.amount_paid_minor,
    dueDate: d.dueDate,
    todayDate: today,
  });

  const { error } = await supabase
    .from("invoices")
    .update({
      client_id: d.clientId,
      invoice_number: d.invoiceNumber,
      title: d.title,
      description: d.description || null,
      issue_date: d.issueDate,
      due_date: d.dueDate,
      currency,
      subtotal_minor: subtotalMinor,
      tax_minor: taxMinor,
      total_minor: totalMinor,
      notes: d.notes || null,
      status: nextStatus,
    })
    .eq("id", invoiceId)
    .eq("workspace_id", ctx.workspace.id);

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to update invoice."),
    };
  }

  await syncReminderJobsForInvoice({
    workspaceId: ctx.workspace.id,
    invoiceId,
    dueDate: d.dueDate,
    status: nextStatus,
    timezone: ctx.workspace.timezone,
  });

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/dashboard");
  revalidatePath("/reminders");
  return { ok: true };
}

export async function updateInvoiceLifecycleAction(params: {
  invoiceId: string;
  action: "cancel" | "archive" | "restore" | "publish";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(
    ctx.role,
    ["owner", "admin", "member"],
    "update invoice status"
  );

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", params.invoiceId)
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Invoice not found in your workspace." };
  }

  const today = getLocalDateString(ctx.workspace.timezone);
  let updates: Record<string, unknown> = {};
  let nextStatus = existing.status as InvoiceStatus;

  if (params.action === "cancel") {
    if (existing.amount_paid_minor > 0) {
      return {
        ok: false,
        error: "Cannot cancel an invoice that already has recorded payments.",
      };
    }
    nextStatus = "cancelled";
    updates = { status: "cancelled" };
  } else if (params.action === "publish") {
    nextStatus = deriveInvoiceStatus({
      currentStatus: "unpaid",
      totalMinor: existing.total_minor,
      amountPaidMinor: existing.amount_paid_minor,
      dueDate: existing.due_date,
      todayDate: today,
    });
    updates = { status: nextStatus };
  } else if (params.action === "archive") {
    updates = { archived_at: new Date().toISOString() };
  } else if (params.action === "restore") {
    updates = { archived_at: null };
  }

  const { error } = await supabase
    .from("invoices")
    .update(updates)
    .eq("id", params.invoiceId)
    .eq("workspace_id", ctx.workspace.id);

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to update invoice."),
    };
  }

  if (params.action === "cancel" || params.action === "archive") {
    await supabase
      .from("reminder_jobs")
      .update({ status: "cancelled" })
      .eq("workspace_id", ctx.workspace.id)
      .eq("invoice_id", params.invoiceId)
      .eq("status", "scheduled");
  } else if (params.action === "publish" || params.action === "restore") {
    await syncReminderJobsForInvoice({
      workspaceId: ctx.workspace.id,
      invoiceId: params.invoiceId,
      dueDate: existing.due_date,
      status: nextStatus,
      timezone: ctx.workspace.timezone,
    });
  }

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${params.invoiceId}`);
  revalidatePath("/dashboard");
  revalidatePath("/reminders");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  assertWorkspaceRole,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import {
  paymentPromiseSchema,
  type PaymentPromiseInput,
} from "@/lib/validations/promise";
import {
  formatMinorCurrency,
  parseMajorToMinor,
} from "@/lib/calculations/currency";
import { getLocalDateString } from "@/lib/calculations/invoice-status";
import { mapDatabaseError } from "@/lib/supabase/errors";
import type { SupportedCurrency } from "@/types/database";

export async function createPaymentPromiseAction(
  input: PaymentPromiseInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(
    ctx.role,
    ["owner", "admin", "member"],
    "record payment promises"
  );

  const parsed = paymentPromiseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid promise details",
    };
  }

  const d = parsed.data;
  const supabase = await createServerSupabaseClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, client_id, invoice_number, currency, total_minor, amount_paid_minor, status")
    .eq("id", d.invoiceId)
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();

  if (!invoice) {
    return { ok: false, error: "Invoice not found in your workspace." };
  }

  if (invoice.status === "paid" || invoice.status === "cancelled") {
    return {
      ok: false,
      error: `Cannot log a payment promise on a ${invoice.status} invoice.`,
    };
  }

  const currency = invoice.currency as SupportedCurrency;
  let promisedAmountMinor = 0;
  try {
    promisedAmountMinor = parseMajorToMinor(d.promisedAmount, currency);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Invalid promised amount",
    };
  }

  if (promisedAmountMinor <= 0) {
    return {
      ok: false,
      error: "Promised amount must be greater than zero.",
    };
  }

  const today = getLocalDateString(ctx.workspace.timezone);
  const initialStatus = d.promisedDate < today ? "missed" : "pending";

  const { error } = await supabase.from("payment_promises").insert({
    workspace_id: ctx.workspace.id,
    invoice_id: invoice.id,
    promised_amount_minor: promisedAmountMinor,
    promised_date: d.promisedDate,
    status: initialStatus,
    client_response: d.clientResponse || null,
    internal_notes: d.internalNotes || null,
  });

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to record payment promise."),
    };
  }

  await supabase.from("communication_events").insert({
    workspace_id: ctx.workspace.id,
    client_id: invoice.client_id,
    invoice_id: invoice.id,
    event_type: "payment_promise",
    description: `Client promised ${formatMinorCurrency(
      promisedAmountMinor,
      currency
    )} by ${d.promisedDate}${d.clientResponse ? `: "${d.clientResponse}"` : "."}`,
    metadata: {
      promised_amount_minor: promisedAmountMinor,
      promised_date: d.promisedDate,
    },
  });

  revalidatePath(`/invoices/${invoice.id}`);
  revalidatePath(`/clients/${invoice.client_id}`);
  revalidatePath("/dashboard");
  revalidatePath("/reminders");
  return { ok: true };
}

export async function updatePromiseStatusAction(params: {
  promiseId: string;
  status: "fulfilled" | "missed" | "cancelled";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(
    ctx.role,
    ["owner", "admin", "member"],
    "update payment promises"
  );

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from("payment_promises")
    .select("id, invoice_id, promised_date, invoice:invoices(client_id, invoice_number)")
    .eq("id", params.promiseId)
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Payment promise not found." };
  }

  const { error } = await supabase
    .from("payment_promises")
    .update({ status: params.status })
    .eq("id", params.promiseId)
    .eq("workspace_id", ctx.workspace.id);

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to update promise status."),
    };
  }

  const inv = existing.invoice as unknown as {
    client_id: string;
    invoice_number: string;
  } | null;

  if (inv && (params.status === "fulfilled" || params.status === "missed")) {
    await supabase.from("communication_events").insert({
      workspace_id: ctx.workspace.id,
      client_id: inv.client_id,
      invoice_id: existing.invoice_id,
      event_type:
        params.status === "fulfilled" ? "promise_fulfilled" : "promise_missed",
      description:
        params.status === "fulfilled"
          ? `Payment promise for ${inv.invoice_number} (${existing.promised_date}) marked fulfilled.`
          : `Payment promise for ${inv.invoice_number} (${existing.promised_date}) marked missed.`,
      metadata: { payment_promise_id: existing.id },
    });
  }

  revalidatePath(`/invoices/${existing.invoice_id}`);
  if (inv) revalidatePath(`/clients/${inv.client_id}`);
  revalidatePath("/dashboard");
  revalidatePath("/reminders");
  return { ok: true };
}

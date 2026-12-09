"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  assertWorkspaceRole,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import {
  paymentSchema,
  validatePaymentAgainstBalance,
  type PaymentInput,
} from "@/lib/validations/payment";
import { formatMinorCurrency } from "@/lib/calculations/currency";
import { calculateOutstandingMinor } from "@/lib/calculations/invoice-status";
import { mapDatabaseError } from "@/lib/supabase/errors";
import type { SupportedCurrency } from "@/types/database";

export async function recordPaymentAction(
  input: PaymentInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(ctx.role, ["owner", "admin", "member"], "record payments");

  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment details",
    };
  }

  const d = parsed.data;
  const supabase = await createServerSupabaseClient();

  const { data: invoice, error: invError } = await supabase
    .from("invoices")
    .select("id, client_id, invoice_number, currency, total_minor, amount_paid_minor, status")
    .eq("id", d.invoiceId)
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();

  if (invError || !invoice) {
    return { ok: false, error: "Invoice not found in your workspace." };
  }

  if (invoice.status === "cancelled" || invoice.status === "draft") {
    return {
      ok: false,
      error: `Cannot record a payment on a ${invoice.status} invoice.`,
    };
  }

  const remainingMinor = calculateOutstandingMinor(
    invoice.total_minor,
    invoice.amount_paid_minor
  );

  if (remainingMinor <= 0) {
    return { ok: false, error: "This invoice is already fully paid." };
  }

  const currency = invoice.currency as SupportedCurrency;
  const amountCheck = validatePaymentAgainstBalance({
    amountStr: d.amount,
    currency,
    remainingMinor,
  });

  if (!amountCheck.ok) {
    return { ok: false, error: amountCheck.error };
  }

  const { error: insertError } = await supabase.from("payments").insert({
    workspace_id: ctx.workspace.id,
    invoice_id: invoice.id,
    amount_minor: amountCheck.amountMinor,
    currency,
    payment_date: d.paymentDate,
    payment_method: d.paymentMethod,
    transaction_reference: d.transactionReference || null,
    notes: d.notes || null,
  });

  if (insertError) {
    return {
      ok: false,
      error: mapDatabaseError(insertError, "Failed to record payment."),
    };
  }

  const isNowPaid =
    invoice.amount_paid_minor + amountCheck.amountMinor >= invoice.total_minor;

  // Cancel any future scheduled reminders if invoice is now paid in full
  if (isNowPaid) {
    await supabase
      .from("reminder_jobs")
      .update({ status: "cancelled" })
      .eq("workspace_id", ctx.workspace.id)
      .eq("invoice_id", invoice.id)
      .eq("status", "scheduled");
  }

  const formattedAmount = formatMinorCurrency(amountCheck.amountMinor, currency);
  await supabase.from("communication_events").insert({
    workspace_id: ctx.workspace.id,
    client_id: invoice.client_id,
    invoice_id: invoice.id,
    event_type: "payment_recorded",
    description: `Recorded ${d.paymentMethod.replace("_", " ")} payment of ${formattedAmount} on ${d.paymentDate}${d.transactionReference ? ` (Ref: ${d.transactionReference})` : ""}.`,
    metadata: {
      amount_minor: amountCheck.amountMinor,
      currency,
      payment_method: d.paymentMethod,
      transaction_reference: d.transactionReference || null,
    },
  });

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${invoice.id}`);
  revalidatePath(`/clients/${invoice.client_id}`);
  revalidatePath("/dashboard");
  revalidatePath("/reminders");
  return { ok: true };
}

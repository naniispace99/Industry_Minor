export function mapDatabaseError(error: unknown, fallbackMessage: string): string {
  if (!error || typeof error !== "object") {
    return fallbackMessage;
  }

  const err = error as { code?: string; message?: string };

  if (err.code === "23505") {
    if (err.message?.includes("uq_invoices_workspace_number")) {
      return "An invoice with this invoice number already exists in your workspace.";
    }
    if (err.message?.includes("uq_payments_tx_ref_per_invoice")) {
      return "A payment with this transaction reference has already been recorded for this invoice.";
    }
    return "A matching record already exists.";
  }

  if (err.code === "23503") {
    return "This record is linked to existing invoices or payments and cannot be removed.";
  }

  if (err.code === "42501") {
    return "You do not have permission to perform this action.";
  }

  if (err.message?.includes("exceeds remaining invoice balance")) {
    return "Payment amount cannot exceed the remaining invoice balance.";
  }

  if (err.message?.includes("cancelled invoice")) {
    return "Cannot record a payment on a cancelled invoice.";
  }

  if (err.message?.includes("currency")) {
    return "Payment currency must match the invoice currency.";
  }

  return fallbackMessage;
}

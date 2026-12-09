import type { InvoiceStatus, PromiseStatus } from "@/types/database";

/**
 * Returns YYYY-MM-DD for the current instant in the specified IANA timezone.
 */
export function getLocalDateString(
  timezone: string = "UTC",
  now: Date = new Date()
): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function calculateOutstandingMinor(
  totalMinor: number,
  amountPaidMinor: number
): number {
  if (!Number.isSafeInteger(totalMinor) || !Number.isSafeInteger(amountPaidMinor)) {
    throw new Error("Monetary values must be safe integers");
  }
  return Math.max(0, totalMinor - amountPaidMinor);
}

/**
 * Derives invoice status consistently from stored status, payments, and due date.
 * Draft and cancelled invoices keep their explicit workflow status.
 */
export function deriveInvoiceStatus(params: {
  currentStatus: InvoiceStatus;
  totalMinor: number;
  amountPaidMinor: number;
  dueDate: string; // YYYY-MM-DD
  todayDate: string; // YYYY-MM-DD in workspace timezone
}): InvoiceStatus {
  const { currentStatus, totalMinor, amountPaidMinor, dueDate, todayDate } = params;

  if (currentStatus === "cancelled" || currentStatus === "draft") {
    return currentStatus;
  }

  if (amountPaidMinor >= totalMinor && totalMinor > 0) {
    return "paid";
  }

  if (dueDate < todayDate) {
    return "overdue";
  }

  if (amountPaidMinor > 0) {
    return "partially_paid";
  }

  return "unpaid";
}

export function derivePromiseStatus(params: {
  currentStatus: PromiseStatus;
  promisedDate: string; // YYYY-MM-DD
  todayDate: string; // YYYY-MM-DD in workspace timezone
  invoiceStatus: InvoiceStatus;
  invoiceAmountPaidMinor: number;
  invoiceTotalMinor: number;
}): PromiseStatus {
  const {
    currentStatus,
    promisedDate,
    todayDate,
    invoiceStatus,
    invoiceAmountPaidMinor,
    invoiceTotalMinor,
  } = params;

  if (currentStatus === "cancelled" || currentStatus === "fulfilled") {
    return currentStatus;
  }

  if (invoiceStatus === "paid" || invoiceAmountPaidMinor >= invoiceTotalMinor) {
    return "fulfilled";
  }

  if (promisedDate < todayDate) {
    return "missed";
  }

  return "pending";
}

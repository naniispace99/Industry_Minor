import { z } from "zod";
import { parseMajorToMinor } from "@/lib/calculations/currency";
import type { SupportedCurrency } from "@/types/database";

export const paymentSchema = z.object({
  invoiceId: z.string().uuid("Invalid invoice ID"),
  amount: z.string().trim().min(1, "Payment amount is required"),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid payment date"),
  paymentMethod: z.enum(["bank_transfer", "upi", "cash", "card", "other"]),
  transactionReference: z.string().trim().max(120).optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export function validatePaymentAgainstBalance(params: {
  amountStr: string;
  currency: SupportedCurrency;
  remainingMinor: number;
}): { ok: true; amountMinor: number } | { ok: false; error: string } {
  let amountMinor = 0;
  try {
    amountMinor = parseMajorToMinor(params.amountStr, params.currency);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Invalid payment amount",
    };
  }

  if (amountMinor <= 0) {
    return { ok: false, error: "Payment amount must be greater than zero" };
  }

  if (amountMinor > params.remainingMinor) {
    return {
      ok: false,
      error: "Payment amount cannot exceed the remaining invoice balance",
    };
  }

  return { ok: true, amountMinor };
}

export type PaymentInput = z.infer<typeof paymentSchema>;

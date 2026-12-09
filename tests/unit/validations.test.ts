import { describe, expect, it } from "vitest";
import { invoiceFormSchema } from "@/lib/validations/invoice";
import { validatePaymentAgainstBalance } from "@/lib/validations/payment";
import { clientSchema } from "@/lib/validations/client";

describe("validation schemas", () => {
  it("validates invoice due date and positive total", () => {
    const valid = invoiceFormSchema.safeParse({
      invoiceNumber: "INV-1001",
      clientId: "550e8400-e29b-41d4-a716-446655440000",
      title: "Website Redesign Milestone 1",
      issueDate: "2026-12-01",
      dueDate: "2026-12-15",
      currency: "INR",
      subtotalAmount: "25000",
      taxAmount: "4500",
      status: "unpaid",
    });
    expect(valid.success).toBe(true);

    const badDate = invoiceFormSchema.safeParse({
      invoiceNumber: "INV-1002",
      clientId: "550e8400-e29b-41d4-a716-446655440000",
      title: "Website Redesign",
      issueDate: "2026-12-15",
      dueDate: "2026-12-01",
      currency: "USD",
      subtotalAmount: "500",
      taxAmount: "0",
      status: "unpaid",
    });
    expect(badDate.success).toBe(false);

    const zeroAmount = invoiceFormSchema.safeParse({
      invoiceNumber: "INV-1003",
      clientId: "550e8400-e29b-41d4-a716-446655440000",
      title: "Zero Invoice",
      issueDate: "2026-12-01",
      dueDate: "2026-12-15",
      currency: "USD",
      subtotalAmount: "0",
      taxAmount: "0",
      status: "unpaid",
    });
    expect(zeroAmount.success).toBe(false);
  });

  it("prevents overpayments and non-positive payments", () => {
    expect(
      validatePaymentAgainstBalance({
        amountStr: "500.00",
        currency: "USD",
        remainingMinor: 50000,
      })
    ).toEqual({ ok: true, amountMinor: 50000 });

    const overpay = validatePaymentAgainstBalance({
      amountStr: "500.01",
      currency: "USD",
      remainingMinor: 50000,
    });
    expect(overpay.ok).toBe(false);

    const zeroPay = validatePaymentAgainstBalance({
      amountStr: "0",
      currency: "USD",
      remainingMinor: 50000,
    });
    expect(zeroPay.ok).toBe(false);
  });

  it("validates client email addresses", () => {
    expect(
      clientSchema.safeParse({
        name: "Priya Sharma",
        email: "not-an-email",
      }).success
    ).toBe(false);

    expect(
      clientSchema.safeParse({
        name: "Priya Sharma",
        email: "priya@acme.io",
      }).success
    ).toBe(true);
  });
});

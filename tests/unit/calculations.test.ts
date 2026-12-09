import { describe, expect, it } from "vitest";
import {
  formatMinorCurrency,
  minorToMajorString,
  parseMajorToMinor,
} from "@/lib/calculations/currency";
import {
  calculateOutstandingMinor,
  deriveInvoiceStatus,
  derivePromiseStatus,
} from "@/lib/calculations/invoice-status";

describe("currency minor-unit calculations", () => {
  it("parses decimal strings without floating-point drift", () => {
    expect(parseMajorToMinor("19.99", "USD")).toBe(1999);
    expect(parseMajorToMinor("0.10", "INR")).toBe(10);
    expect(parseMajorToMinor("1,25,000.50", "INR")).toBe(12500050);
    expect(parseMajorToMinor("100", "EUR")).toBe(10000);
  });

  it("rejects excessive decimal places or invalid strings", () => {
    expect(() => parseMajorToMinor("12.345", "USD")).toThrow();
    expect(() => parseMajorToMinor("abc", "GBP")).toThrow();
  });

  it("formats minor units accurately for supported currencies", () => {
    expect(formatMinorCurrency(100000, "INR")).toBe("₹1,000");
    expect(formatMinorCurrency(125050, "USD")).toBe("$1,250.50");
    expect(formatMinorCurrency(5099, "GBP")).toBe("£50.99");
    expect(minorToMajorString(125050, "USD")).toBe("1250.50");
  });
});

describe("invoice balance and status derivation", () => {
  it("computes outstanding balance safely", () => {
    expect(calculateOutstandingMinor(50000, 15000)).toBe(35000);
    expect(calculateOutstandingMinor(50000, 60000)).toBe(0);
  });

  it("derives consistent statuses from payments and due dates", () => {
    expect(
      deriveInvoiceStatus({
        currentStatus: "draft",
        totalMinor: 10000,
        amountPaidMinor: 0,
        dueDate: "2025-01-01",
        todayDate: "2026-01-01",
      })
    ).toBe("draft");

    expect(
      deriveInvoiceStatus({
        currentStatus: "cancelled",
        totalMinor: 10000,
        amountPaidMinor: 0,
        dueDate: "2025-01-01",
        todayDate: "2026-01-01",
      })
    ).toBe("cancelled");

    expect(
      deriveInvoiceStatus({
        currentStatus: "unpaid",
        totalMinor: 10000,
        amountPaidMinor: 10000,
        dueDate: "2025-01-01",
        todayDate: "2026-01-01",
      })
    ).toBe("paid");

    expect(
      deriveInvoiceStatus({
        currentStatus: "unpaid",
        totalMinor: 10000,
        amountPaidMinor: 2500,
        dueDate: "2025-01-01",
        todayDate: "2026-01-01",
      })
    ).toBe("overdue");

    expect(
      deriveInvoiceStatus({
        currentStatus: "unpaid",
        totalMinor: 10000,
        amountPaidMinor: 2500,
        dueDate: "2026-12-31",
        todayDate: "2026-12-06",
      })
    ).toBe("partially_paid");
  });

  it("derives payment promise statuses accurately", () => {
    expect(
      derivePromiseStatus({
        currentStatus: "pending",
        promisedDate: "2026-12-01",
        todayDate: "2026-12-06",
        invoiceStatus: "overdue",
        invoiceAmountPaidMinor: 0,
        invoiceTotalMinor: 10000,
      })
    ).toBe("missed");

    expect(
      derivePromiseStatus({
        currentStatus: "pending",
        promisedDate: "2026-12-01",
        todayDate: "2026-12-06",
        invoiceStatus: "paid",
        invoiceAmountPaidMinor: 10000,
        invoiceTotalMinor: 10000,
      })
    ).toBe("fulfilled");
  });
});

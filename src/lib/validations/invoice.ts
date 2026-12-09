import { z } from "zod";
import { CURRENCY_LIST, parseMajorToMinor } from "@/lib/calculations/currency";
import type { SupportedCurrency } from "@/types/database";

export const invoiceFormSchema = z
  .object({
    invoiceNumber: z
      .string()
      .trim()
      .min(1, "Invoice number is required")
      .max(60, "Invoice number is too long"),
    clientId: z.string().uuid("Select a valid client"),
    title: z.string().trim().min(2, "Invoice title is required").max(160),
    description: z.string().trim().max(2000).optional().or(z.literal("")),
    issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid issue date"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid due date"),
    currency: z.enum(CURRENCY_LIST as [string, ...string[]]),
    subtotalAmount: z.string().trim().min(1, "Subtotal is required"),
    taxAmount: z.string().trim().optional().default("0"),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    status: z.enum(["draft", "unpaid"]).default("unpaid"),
  })
  .superRefine((data, ctx) => {
    if (data.dueDate < data.issueDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Due date must not precede issue date",
        path: ["dueDate"],
      });
    }

    const currency = data.currency as SupportedCurrency;
    let subtotalMinor = 0;
    let taxMinor = 0;

    try {
      subtotalMinor = parseMajorToMinor(data.subtotalAmount, currency);
      if (subtotalMinor < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Subtotal cannot be negative",
          path: ["subtotalAmount"],
        });
      }
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid subtotal",
        path: ["subtotalAmount"],
      });
    }

    try {
      taxMinor = parseMajorToMinor(data.taxAmount || "0", currency);
      if (taxMinor < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Tax cannot be negative",
          path: ["taxAmount"],
        });
      }
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid tax amount",
        path: ["taxAmount"],
      });
    }

    if (subtotalMinor + taxMinor <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Total invoice amount must be greater than zero",
        path: ["subtotalAmount"],
      });
    }
  });

export type InvoiceFormInput = z.infer<typeof invoiceFormSchema>;

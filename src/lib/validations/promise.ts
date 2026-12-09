import { z } from "zod";

export const paymentPromiseSchema = z.object({
  invoiceId: z.string().uuid("Invalid invoice ID"),
  promisedAmount: z.string().trim().min(1, "Promised amount is required"),
  promisedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid promised date"),
  clientResponse: z.string().trim().max(1000).optional().or(z.literal("")),
  internalNotes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const reminderScheduleStepSchema = z.object({
  key: z.string().min(1).max(40),
  offset_days: z.number().int().min(-60).max(180),
  label: z.string().trim().min(1).max(80),
  enabled: z.boolean(),
});

export const reminderSettingsSchema = z.object({
  enabled: z.boolean(),
  timezone: z.string().trim().min(2).max(80),
  paymentInstructions: z.string().trim().max(2000).optional().or(z.literal("")),
  reminderSchedule: z.array(reminderScheduleStepSchema).min(1).max(10),
  emailTemplate: z.object({
    subject: z.string().trim().min(3, "Subject is required").max(200),
    greeting: z.string().trim().min(1, "Greeting is required").max(200),
    body: z.string().trim().min(10, "Body is required").max(4000),
    closing: z.string().trim().min(1, "Closing is required").max(300),
  }),
});

export type PaymentPromiseInput = z.infer<typeof paymentPromiseSchema>;
export type ReminderSettingsInput = z.infer<typeof reminderSettingsSchema>;

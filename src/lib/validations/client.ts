import { z } from "zod";

export const clientSchema = z.object({
  name: z.string().trim().min(2, "Client name is required").max(120),
  companyName: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid client email"),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().or(z.literal("")),
  billingAddress: z.string().trim().max(500).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  remindersPaused: z.boolean().optional().default(false),
});

export type ClientInput = z.infer<typeof clientSchema>;

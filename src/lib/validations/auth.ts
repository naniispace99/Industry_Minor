import { z } from "zod";
import { CURRENCY_LIST } from "@/lib/calculations/currency";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name is too long"),
  businessName: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters")
    .max(120, "Business name is too long"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const onboardingSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  businessName: z.string().trim().min(2, "Business name is required").max(120),
  businessEmail: z.string().trim().email("Enter a valid business email"),
  country: z.string().trim().min(2, "Country is required").max(80),
  currency: z.enum(CURRENCY_LIST as [string, ...string[]]),
  timezone: z.string().trim().min(2, "Timezone is required").max(80),
  businessType: z
    .enum([
      "freelance_development",
      "marketing_agency",
      "design_agency",
      "consulting",
      "other",
    ])
    .optional(),
  invoiceTrackingMethod: z
    .enum(["spreadsheet", "accounting_software", "manually", "other"])
    .optional(),
  remindersEnabled: z.boolean().default(true),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;

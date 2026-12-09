import type { SubscriptionPlan } from "@/types/database";

export interface PlanLimits {
  plan: SubscriptionPlan;
  label: string;
  priceLabel: string;
  maxActiveClients: number | null; // null = unlimited
  maxTotalInvoices: number | null;
  automatedReminders: boolean;
}

export const PLAN_CATALOG: Record<SubscriptionPlan, PlanLimits> = {
  free: {
    plan: "free",
    label: "Free",
    priceLabel: "₹0/month",
    maxActiveClients: 5,
    maxTotalInvoices: 10,
    automatedReminders: false,
  },
  starter: {
    plan: "starter",
    label: "Starter",
    priceLabel: "₹499/month",
    maxActiveClients: 50,
    maxTotalInvoices: 250,
    automatedReminders: true,
  },
  agency: {
    plan: "agency",
    label: "Agency",
    priceLabel: "₹999/month",
    maxActiveClients: null,
    maxTotalInvoices: null,
    automatedReminders: true,
  },
};

export function getEffectivePlan(
  plan: SubscriptionPlan,
  subscriptionStatus: string
): SubscriptionPlan {
  if (subscriptionStatus === "active" || subscriptionStatus === "trialing") {
    return plan;
  }
  return "free";
}

export function canAddClient(params: {
  plan: SubscriptionPlan;
  status: string;
  currentActiveClients: number;
}): { allowed: boolean; reason?: string } {
  const effectivePlan = getEffectivePlan(params.plan, params.status);
  const limits = PLAN_CATALOG[effectivePlan];
  if (
    limits.maxActiveClients !== null &&
    params.currentActiveClients >= limits.maxActiveClients
  ) {
    return {
      allowed: false,
      reason: `Your ${limits.label} plan supports up to ${limits.maxActiveClients} active clients. Archive an unused client or upgrade your plan.`,
    };
  }
  return { allowed: true };
}

export function canCreateInvoice(params: {
  plan: SubscriptionPlan;
  status: string;
  currentInvoiceCount: number;
}): { allowed: boolean; reason?: string } {
  const effectivePlan = getEffectivePlan(params.plan, params.status);
  const limits = PLAN_CATALOG[effectivePlan];
  if (
    limits.maxTotalInvoices !== null &&
    params.currentInvoiceCount >= limits.maxTotalInvoices
  ) {
    return {
      allowed: false,
      reason: `Your ${limits.label} plan supports up to ${limits.maxTotalInvoices} invoices. Upgrade your plan to create more.`,
    };
  }
  return { allowed: true };
}

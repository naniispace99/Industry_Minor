import Link from "next/link";
import { ArrowRight, Bell, Building2, CreditCard, User } from "lucide-react";
import { requireWorkspaceContext } from "@/lib/permissions/workspace";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { PLAN_CATALOG } from "@/services/billing/plan-limits";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createServerSupabaseClient();

  const [{ count: clientCount }, { count: invoiceCount }] = await Promise.all([
    supabase
      .from("clients")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", ctx.workspace.id)
      .is("archived_at", null),
    supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", ctx.workspace.id),
  ]);

  const plan = PLAN_CATALOG[ctx.subscription.plan];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your workspace profile, reminder automation, and account
          security.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/settings/profile" className="group">
          <Card className="h-full transition-colors group-hover:border-indigo-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-2.5">
                <User className="h-5 w-5 text-indigo-600" />
                <CardTitle>Profile &amp; Workspace</CardTitle>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </CardHeader>
            <CardContent className="text-sm text-slate-600">
              Update your name, business details, default currency (
              {ctx.workspace.currency}), timezone, password, or delete account.
            </CardContent>
          </Card>
        </Link>

        <Link href="/settings/reminders" className="group">
          <Card className="h-full transition-colors group-hover:border-indigo-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-2.5">
                <Bell className="h-5 w-5 text-indigo-600" />
                <CardTitle>Reminder Automation</CardTitle>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </CardHeader>
            <CardContent className="text-sm text-slate-600">
              Configure automated schedule offsets, polite email templates, live
              previews, and payment instructions.
            </CardContent>
          </Card>
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-5 w-5 text-indigo-600" />
            <CardTitle>Plan &amp; Workspace Usage</CardTitle>
          </div>
          <Badge variant="default" className="capitalize">
            {plan.label} ({plan.priceLabel})
          </Badge>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Active Clients</p>
            <p className="mt-1 tabular-nums text-xl font-semibold text-slate-900">
              {clientCount ?? 0}
              <span className="text-sm font-normal text-slate-500">
                {" "}
                / {plan.maxActiveClients ?? "Unlimited"}
              </span>
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Total Invoices</p>
            <p className="mt-1 tabular-nums text-xl font-semibold text-slate-900">
              {invoiceCount ?? 0}
              <span className="text-sm font-normal text-slate-500">
                {" "}
                / {plan.maxTotalInvoices ?? "Unlimited"}
              </span>
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              Workspace Role
            </div>
            <p className="mt-1 text-xl font-semibold capitalize text-slate-900">
              {ctx.role}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

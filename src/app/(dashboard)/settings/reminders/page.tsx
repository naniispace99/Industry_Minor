import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  canManageWorkspaceSettings,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ReminderSettings } from "@/types/database";
import { ReminderSettingsForm } from "@/components/reminders/reminder-settings-form";

export const metadata = {
  title: "Reminder Settings",
};

export default async function ReminderSettingsPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createServerSupabaseClient();

  const { data: settings } = await supabase
    .from("reminder_settings")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();

  const effectiveSettings: ReminderSettings = (settings as ReminderSettings | null) ?? {
    id: "",
    workspace_id: ctx.workspace.id,
    enabled: true,
    timezone: ctx.workspace.timezone,
    reminder_schedule: [
      { key: "before_due_3", offset_days: -3, label: "3 days before due date", enabled: true },
      { key: "on_due_0", offset_days: 0, label: "On due date", enabled: true },
      { key: "after_due_3", offset_days: 3, label: "3 days after due date", enabled: true },
      { key: "after_due_7", offset_days: 7, label: "7 days after due date", enabled: true },
      { key: "after_due_14", offset_days: 14, label: "14 days after due date", enabled: true },
    ],
    email_template: {
      subject: "Payment reminder: Invoice {{invoice_number}} ({{outstanding_amount}})",
      greeting: "Hi {{client_name}},",
      body: "This is a polite reminder regarding invoice {{invoice_number}} for {{outstanding_amount}}, due on {{due_date}}.",
      closing: "Thank you for your business,\n{{workspace_name}}",
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/settings"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to settings
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Reminder Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Customize your automated follow-up timing, email template, and payment
          instructions.
        </p>
      </div>

      <ReminderSettingsForm
        settings={effectiveSettings}
        workspaceName={ctx.workspace.name}
        workspaceEmail={ctx.workspace.business_email ?? ctx.userEmail}
        workspaceCurrency={ctx.workspace.currency}
        initialPaymentInstructions={ctx.workspace.payment_instructions ?? ""}
        canManage={canManageWorkspaceSettings(ctx.role)}
      />
    </div>
  );
}

import Link from "next/link";
import { Settings } from "lucide-react";
import {
  canWriteWorkspace,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  derivePromiseStatus,
  getLocalDateString,
} from "@/lib/calculations/invoice-status";
import type { ReminderJobWithDetails } from "@/services/reminders/reminder-service";
import type { DashboardPromiseItem } from "@/services/dashboard/dashboard-service";
import type { Invoice, ReminderSettings } from "@/types/database";
import { Button } from "@/components/ui/button";
import { RemindersDashboard } from "@/components/reminders/reminders-dashboard";

export const metadata = {
  title: "Reminders",
};

export default async function RemindersPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createServerSupabaseClient();
  const today = getLocalDateString(ctx.workspace.timezone);

  const [{ data: jobs }, { data: settings }, { data: promisesRaw }] =
    await Promise.all([
      supabase
        .from("reminder_jobs")
        .select(
          "*, invoice:invoices(id, invoice_number, title, due_date, currency, total_minor, amount_paid_minor, status, client:clients(id, name, email, reminders_paused))"
        )
        .eq("workspace_id", ctx.workspace.id)
        .order("scheduled_at", { ascending: true })
        .limit(150),
      supabase
        .from("reminder_settings")
        .select("enabled")
        .eq("workspace_id", ctx.workspace.id)
        .maybeSingle(),
      supabase
        .from("payment_promises")
        .select(
          "*, invoice:invoices(id, invoice_number, currency, status, total_minor, amount_paid_minor, client:clients(id, name))"
        )
        .eq("workspace_id", ctx.workspace.id)
        .in("status", ["pending", "missed"])
        .order("promised_date", { ascending: true }),
    ]);

  const missedPromises: DashboardPromiseItem[] = [];
  for (const row of (promisesRaw ?? []) as unknown as (DashboardPromiseItem & {
    invoice: {
      id: string;
      invoice_number: string;
      currency: Invoice["currency"];
      status: Invoice["status"];
      total_minor: number;
      amount_paid_minor: number;
      client: { id: string; name: string };
    } | null;
  })[]) {
    if (!row.invoice) continue;
    const effective = derivePromiseStatus({
      currentStatus: row.status,
      promisedDate: row.promised_date,
      todayDate: today,
      invoiceStatus: row.invoice.status,
      invoiceAmountPaidMinor: row.invoice.amount_paid_minor,
      invoiceTotalMinor: row.invoice.total_minor,
    });
    if (effective === "missed") {
      missedPromises.push({ ...row, status: "missed" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Reminders
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor scheduled follow-ups, delivery history, and missed payment
            commitments.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/settings/reminders">
            <Settings className="h-4 w-4" />
            Configure schedule &amp; template
          </Link>
        </Button>
      </div>

      <RemindersDashboard
        jobs={(jobs ?? []) as unknown as ReminderJobWithDetails[]}
        missedPromises={missedPromises}
        automationEnabled={(settings as ReminderSettings | null)?.enabled ?? true}
        canWrite={canWriteWorkspace(ctx.role)}
      />
    </div>
  );
}

import { notFound } from "next/navigation";
import {
  canWriteWorkspace,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { getLocalDateString } from "@/lib/calculations/invoice-status";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getInvoiceDetail } from "@/services/invoices/invoice-service";
import { InvoiceDetailView } from "@/components/invoices/invoice-detail-view";
import { SendManualReminderButton } from "@/components/reminders/send-manual-reminder-button";
import { PromisesPanel } from "@/components/invoices/promises-panel";
import type { Client } from "@/types/database";

export const metadata = {
  title: "Invoice Details",
};

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireWorkspaceContext();

  const [detail, clientsRes] = await Promise.all([
    getInvoiceDetail({
      workspaceId: ctx.workspace.id,
      invoiceId: id,
      timezone: ctx.workspace.timezone,
    }),
    (await createServerSupabaseClient())
      .from("clients")
      .select("id, name, company_name, archived_at")
      .eq("workspace_id", ctx.workspace.id)
      .order("name", { ascending: true }),
  ]);

  if (!detail) {
    notFound();
  }

  const canWrite = canWriteWorkspace(ctx.role);
  const todayDate = getLocalDateString(ctx.workspace.timezone);
  const isActionableInvoice =
    canWrite &&
    !detail.invoice.archived_at &&
    detail.invoice.status !== "paid" &&
    detail.invoice.status !== "cancelled" &&
    detail.invoice.status !== "draft";

  return (
    <InvoiceDetailView
      detail={detail}
      clients={(clientsRes.data ?? []) as Pick<Client, "id" | "name" | "company_name" | "archived_at">[]}
      defaultCurrency={ctx.workspace.currency}
      timezone={ctx.workspace.timezone}
      todayDate={todayDate}
      canWrite={canWrite}
      extraActions={
        isActionableInvoice ? (
          <SendManualReminderButton invoiceId={detail.invoice.id} />
        ) : undefined
      }
      promiseSection={
        <PromisesPanel
          invoiceId={detail.invoice.id}
          invoiceNumber={detail.invoice.invoice_number}
          currency={detail.invoice.currency}
          outstandingMinor={detail.invoice.outstanding_minor}
          canLogPromise={isActionableInvoice}
          todayDate={todayDate}
          promises={detail.promises}
        />
      }
    />
  );
}

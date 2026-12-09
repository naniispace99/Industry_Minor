import {
  canWriteWorkspace,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { getLocalDateString } from "@/lib/calculations/invoice-status";
import { listWorkspaceInvoices } from "@/services/invoices/invoice-service";
import { InvoicesTable } from "@/components/invoices/invoices-table";

export const metadata = {
  title: "Invoices",
};

export default async function InvoicesPage() {
  const ctx = await requireWorkspaceContext();
  const invoices = await listWorkspaceInvoices({
    workspaceId: ctx.workspace.id,
    timezone: ctx.workspace.timezone,
    includeArchived: true,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Invoices
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Track unpaid balances, due dates, partial payments, and follow-up
          status.
        </p>
      </div>

      <InvoicesTable
        invoices={invoices}
        canWrite={canWriteWorkspace(ctx.role)}
        todayDate={getLocalDateString(ctx.workspace.timezone)}
      />
    </div>
  );
}

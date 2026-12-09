import {
  canWriteWorkspace,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { listWorkspaceClients } from "@/services/clients/client-service";
import { ClientsTable } from "@/components/clients/clients-table";

export const metadata = {
  title: "Clients",
};

export default async function ClientsPage() {
  const ctx = await requireWorkspaceContext();
  const clients = await listWorkspaceClients({
    workspaceId: ctx.workspace.id,
    timezone: ctx.workspace.timezone,
    includeArchived: true,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Clients
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage client billing contacts, outstanding balances, and reminder
          preferences.
        </p>
      </div>

      <ClientsTable clients={clients} canWrite={canWriteWorkspace(ctx.role)} />
    </div>
  );
}

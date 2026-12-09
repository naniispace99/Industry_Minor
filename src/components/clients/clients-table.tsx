"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { formatMinorCurrency } from "@/lib/calculations/currency";
import {
  archiveClientAction,
  deleteClientAction,
} from "@/services/clients/actions";
import type { ClientWithSummary } from "@/services/clients/client-service";
import type { SupportedCurrency } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EmptyState } from "@/components/layout/empty-state";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";

function formatCurrencyBuckets(
  buckets: Partial<Record<SupportedCurrency, number>>
): string {
  const entries = Object.entries(buckets).filter(([, val]) => (val ?? 0) > 0);
  if (entries.length === 0) return "—";
  return entries
    .map(([curr, val]) =>
      formatMinorCurrency(val ?? 0, curr as SupportedCurrency)
    )
    .join(" · ");
}

export function ClientsTable({
  clients,
  canWrite,
}: {
  clients: ClientWithSummary[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "archived">(
    "active"
  );
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [createOpen, setCreateOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientWithSummary | null>(
    null
  );
  const [confirmAction, setConfirmAction] = useState<{
    type: "archive" | "restore" | "delete";
    client: ClientWithSummary;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const isArchived = Boolean(c.archived_at);
      if (statusFilter === "active" && isArchived) return false;
      if (statusFilter === "archived" && !isArchived) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.company_name?.toLowerCase().includes(q) ?? false) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [clients, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  function executeConfirmAction() {
    if (!confirmAction) return;
    const { type, client } = confirmAction;

    startTransition(async () => {
      const res =
        type === "delete"
          ? await deleteClientAction(client.id)
          : await archiveClientAction(client.id, type === "archive");

      if (!res.ok) {
        toast.error(res.error);
      } else {
        toast.success(
          type === "delete"
            ? "Client deleted"
            : type === "archive"
            ? "Client archived"
            : "Client restored"
        );
        router.refresh();
      }
      setConfirmAction(null);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search clients by name, company, email..."
              className="pl-9"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {(["active", "archived"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setStatusFilter(tab);
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                  statusFilter === tab
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {canWrite && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Add client
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            search
              ? "No matching clients"
              : statusFilter === "archived"
              ? "No archived clients"
              : "No clients added yet"
          }
          description={
            search
              ? "Try adjusting your search query or switching between active and archived clients."
              : statusFilter === "archived"
              ? "Archived clients remain preserved for historical invoice records."
              : "Add your first client to start creating invoices and scheduling follow-ups."
          }
          action={
            canWrite && statusFilter === "active" && !search ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Add your first client
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Invoices</TableHead>
                <TableHead>Outstanding</TableHead>
                <TableHead>Overdue</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((client) => {
                const outstandingText = formatCurrencyBuckets(
                  client.outstandingByCurrency
                );
                const overdueText = formatCurrencyBuckets(
                  client.overdueByCurrency
                );

                return (
                  <TableRow key={client.id}>
                    <TableCell>
                      <Link
                        href={`/clients/${client.id}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {client.name}
                      </Link>
                      {client.company_name && (
                        <p className="text-xs text-slate-500">
                          {client.company_name}
                        </p>
                      )}
                      {client.reminders_paused && (
                        <Badge variant="secondary" className="mt-1 text-[10px]">
                          Reminders paused
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-slate-600">
                      {client.email}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {client.invoiceCount}
                    </TableCell>
                    <TableCell className="tabular-nums font-medium text-slate-900">
                      {outstandingText}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {overdueText === "—" ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span className="font-medium text-red-600">
                          {overdueText}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Actions for ${client.name}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/clients/${client.id}`}>
                              View details
                            </Link>
                          </DropdownMenuItem>
                          {canWrite && (
                            <>
                              <DropdownMenuItem
                                onClick={() => setEditingClient(client)}
                              >
                                <Pencil className="h-4 w-4 text-slate-500" />
                                Edit client
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {client.archived_at ? (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setConfirmAction({
                                      type: "restore",
                                      client,
                                    })
                                  }
                                >
                                  <ArchiveRestore className="h-4 w-4 text-slate-500" />
                                  Restore
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setConfirmAction({
                                      type: "archive",
                                      client,
                                    })
                                  }
                                >
                                  <Archive className="h-4 w-4 text-slate-500" />
                                  Archive
                                </DropdownMenuItem>
                              )}
                              {client.invoiceCount === 0 && (
                                <DropdownMenuItem
                                  className="text-red-600 focus:bg-red-50 focus:text-red-700"
                                  onClick={() =>
                                    setConfirmAction({
                                      type: "delete",
                                      client,
                                    })
                                  }
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              )}
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>
                Page {page} of {totalPages} ({filtered.length} clients)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <ClientFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ClientFormDialog
        open={Boolean(editingClient)}
        onOpenChange={(open) => {
          if (!open) setEditingClient(null);
        }}
        client={editingClient}
      />

      <AlertDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "delete"
                ? "Delete client permanently?"
                : confirmAction?.type === "archive"
                ? "Archive client?"
                : "Restore client?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "delete"
                ? `This will permanently delete ${confirmAction.client.name}. This cannot be undone.`
                : confirmAction?.type === "archive"
                ? `${confirmAction.client.name} will be hidden from active client lists while preserving all invoice and payment history.`
                : `${confirmAction?.client.name} will be restored to your active client list.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeConfirmAction}
              disabled={isPending}
              className={
                confirmAction?.type === "delete"
                  ? "bg-red-600 hover:bg-red-700"
                  : ""
              }
            >
              {isPending ? "Working..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

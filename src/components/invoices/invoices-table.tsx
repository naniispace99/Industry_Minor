"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Ban,
  CreditCard,
  FileText,
  MoreHorizontal,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { formatMinorCurrency } from "@/lib/calculations/currency";
import { updateInvoiceLifecycleAction } from "@/services/invoices/actions";
import type { InvoiceWithClient } from "@/services/invoices/invoice-service";
import type { InvoiceStatus } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { InvoiceStatusBadge } from "@/components/layout/status-badge";
import { RecordPaymentDialog } from "@/components/invoices/record-payment-dialog";

export function InvoicesTable({
  invoices,
  canWrite,
  todayDate,
}: {
  invoices: InvoiceWithClient[];
  canWrite: boolean;
  todayDate: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | InvoiceStatus | "archived">("all");
  const [sortBy, setSortBy] = useState<"newest" | "due_asc" | "amount_desc">("newest");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [paymentTarget, setPaymentTarget] = useState<InvoiceWithClient | null>(null);
  const [confirmLifecycle, setConfirmLifecycle] = useState<{
    invoice: InvoiceWithClient;
    action: "cancel" | "archive" | "restore";
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = invoices.filter((inv) => {
      const isArchived = Boolean(inv.archived_at);
      if (statusFilter === "archived") {
        if (!isArchived) return false;
      } else {
        if (isArchived) return false;
        if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      }

      if (!q) return true;
      return (
        inv.invoice_number.toLowerCase().includes(q) ||
        inv.title.toLowerCase().includes(q) ||
        inv.client.name.toLowerCase().includes(q) ||
        (inv.client.company_name?.toLowerCase().includes(q) ?? false)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "due_asc") return a.due_date.localeCompare(b.due_date);
      if (sortBy === "amount_desc") return b.outstanding_minor - a.outstanding_minor;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [invoices, search, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  function executeLifecycle() {
    if (!confirmLifecycle) return;
    const { invoice, action } = confirmLifecycle;
    startTransition(async () => {
      const res = await updateInvoiceLifecycleAction({
        invoiceId: invoice.id,
        action,
      });
      if (!res.ok) {
        toast.error(res.error);
      } else {
        toast.success(
          action === "cancel"
            ? "Invoice cancelled"
            : action === "archive"
            ? "Invoice archived"
            : "Invoice restored"
        );
        router.refresh();
      }
      setConfirmLifecycle(null);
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
              placeholder="Search invoice #, title, or client..."
              className="pl-9"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val as typeof statusFilter);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[155px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All active</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
              <SelectItem value="partially_paid">Partially paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={sortBy}
            onValueChange={(val) => setSortBy(val as typeof sortBy)}
          >
            <SelectTrigger className="w-[165px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="due_asc">Earliest due date</SelectItem>
              <SelectItem value="amount_desc">Highest balance</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {canWrite && (
          <Button asChild>
            <Link href="/invoices/new">
              <Plus className="h-4 w-4" />
              New invoice
            </Link>
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={search || statusFilter !== "all" ? "No matching invoices" : "No invoices yet"}
          description={
            search || statusFilter !== "all"
              ? "Try adjusting your search or status filter."
              : "Create your first invoice to monitor due dates, record payments, and schedule follow-ups."
          }
          action={
            canWrite && statusFilter === "all" && !search ? (
              <Button asChild>
                <Link href="/invoices/new">
                  <Plus className="h-4 w-4" />
                  Create your first invoice
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Balance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((inv) => {
                const canRecordPay =
                  canWrite &&
                  !inv.archived_at &&
                  inv.status !== "paid" &&
                  inv.status !== "cancelled" &&
                  inv.status !== "draft" &&
                  inv.outstanding_minor > 0;

                return (
                  <TableRow key={inv.id}>
                    <TableCell>
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        {inv.invoice_number}
                      </Link>
                      <p className="max-w-[200px] truncate text-xs text-slate-500">
                        {inv.title}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/clients/${inv.client_id}`}
                        className="font-medium text-slate-800 hover:text-indigo-600"
                      >
                        {inv.client.name}
                      </Link>
                    </TableCell>
                    <TableCell className="tabular-nums text-slate-500">
                      {inv.issue_date}
                    </TableCell>
                    <TableCell className="tabular-nums text-slate-700">
                      {inv.due_date}
                    </TableCell>
                    <TableCell className="tabular-nums font-medium text-slate-900">
                      {formatMinorCurrency(inv.total_minor, inv.currency)}
                    </TableCell>
                    <TableCell className="tabular-nums font-medium">
                      {formatMinorCurrency(inv.outstanding_minor, inv.currency)}
                    </TableCell>
                    <TableCell>
                      <InvoiceStatusBadge status={inv.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Actions for ${inv.invoice_number}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/invoices/${inv.id}`}>
                              View details
                            </Link>
                          </DropdownMenuItem>
                          {canRecordPay && (
                            <DropdownMenuItem
                              onClick={() => setPaymentTarget(inv)}
                            >
                              <CreditCard className="h-4 w-4 text-emerald-600" />
                              Record payment
                            </DropdownMenuItem>
                          )}
                          {canWrite && (
                            <>
                              <DropdownMenuSeparator />
                              {inv.status !== "cancelled" &&
                                inv.amount_paid_minor === 0 && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setConfirmLifecycle({
                                        invoice: inv,
                                        action: "cancel",
                                      })
                                    }
                                  >
                                    <Ban className="h-4 w-4 text-slate-500" />
                                    Cancel invoice
                                  </DropdownMenuItem>
                                )}
                              {inv.archived_at ? (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setConfirmLifecycle({
                                      invoice: inv,
                                      action: "restore",
                                    })
                                  }
                                >
                                  <ArchiveRestore className="h-4 w-4 text-slate-500" />
                                  Restore
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setConfirmLifecycle({
                                      invoice: inv,
                                      action: "archive",
                                    })
                                  }
                                >
                                  <Archive className="h-4 w-4 text-slate-500" />
                                  Archive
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
                Page {page} of {totalPages} ({filtered.length} invoices)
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

      {paymentTarget && (
        <RecordPaymentDialog
          open={Boolean(paymentTarget)}
          onOpenChange={(open) => {
            if (!open) setPaymentTarget(null);
          }}
          invoiceId={paymentTarget.id}
          invoiceNumber={paymentTarget.invoice_number}
          currency={paymentTarget.currency}
          remainingMinor={paymentTarget.outstanding_minor}
          defaultDate={todayDate}
        />
      )}

      <AlertDialog
        open={Boolean(confirmLifecycle)}
        onOpenChange={(open) => {
          if (!open) setConfirmLifecycle(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmLifecycle?.action === "cancel"
                ? "Cancel invoice?"
                : confirmLifecycle?.action === "archive"
                ? "Archive invoice?"
                : "Restore invoice?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmLifecycle?.action === "cancel"
                ? `Invoice ${confirmLifecycle.invoice.invoice_number} will be marked cancelled and pending reminders will stop.`
                : confirmLifecycle?.action === "archive"
                ? `Invoice ${confirmLifecycle?.invoice.invoice_number} will be moved to archived records and scheduled reminders will stop.`
                : `Invoice ${confirmLifecycle?.invoice.invoice_number} will be restored to active records.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Back</AlertDialogCancel>
            <AlertDialogAction onClick={executeLifecycle} disabled={isPending}>
              {isPending ? "Working..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

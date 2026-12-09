"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Ban,
  CheckCircle2,
  CreditCard,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { updateInvoiceLifecycleAction } from "@/services/invoices/actions";
import type { InvoiceWithClient } from "@/services/invoices/invoice-service";
import { Button } from "@/components/ui/button";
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
import { RecordPaymentDialog } from "@/components/invoices/record-payment-dialog";

export function InvoiceDetailActions({
  invoice,
  canWrite,
  todayDate,
  onEditClick,
  extraActions,
}: {
  invoice: InvoiceWithClient;
  canWrite: boolean;
  todayDate: string;
  onEditClick?: () => void;
  extraActions?: React.ReactNode;
}) {
  const router = useRouter();
  const [payOpen, setPayOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    "cancel" | "archive" | "restore" | "publish" | null
  >(null);
  const [isPending, startTransition] = useTransition();

  if (!canWrite) return null;

  const canPay =
    !invoice.archived_at &&
    invoice.status !== "paid" &&
    invoice.status !== "cancelled" &&
    invoice.status !== "draft" &&
    invoice.outstanding_minor > 0;

  function runLifecycle() {
    if (!confirmAction) return;
    startTransition(async () => {
      const res = await updateInvoiceLifecycleAction({
        invoiceId: invoice.id,
        action: confirmAction,
      });
      if (!res.ok) {
        toast.error(res.error);
      } else {
        toast.success("Invoice updated");
        router.refresh();
      }
      setConfirmAction(null);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canPay && (
        <Button size="sm" onClick={() => setPayOpen(true)}>
          <CreditCard className="h-4 w-4" />
          Record payment
        </Button>
      )}

      {invoice.status === "draft" && (
        <Button
          size="sm"
          onClick={() => setConfirmAction("publish")}
          disabled={isPending}
        >
          <CheckCircle2 className="h-4 w-4" />
          Mark as unpaid
        </Button>
      )}

      {extraActions}

      {onEditClick && invoice.status !== "cancelled" && (
        <Button type="button" variant="outline" size="sm" onClick={onEditClick}>
          <Pencil className="h-4 w-4" />
          Edit
        </Button>
      )}

      {invoice.status !== "cancelled" && invoice.amount_paid_minor === 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setConfirmAction("cancel")}
        >
          <Ban className="h-4 w-4" />
          Cancel
        </Button>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          setConfirmAction(invoice.archived_at ? "restore" : "archive")
        }
      >
        {invoice.archived_at ? (
          <>
            <ArchiveRestore className="h-4 w-4" />
            Restore
          </>
        ) : (
          <>
            <Archive className="h-4 w-4" />
            Archive
          </>
        )}
      </Button>

      <RecordPaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        invoiceId={invoice.id}
        invoiceNumber={invoice.invoice_number}
        currency={invoice.currency}
        remainingMinor={invoice.outstanding_minor}
        defaultDate={todayDate}
      />

      <AlertDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm invoice update</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction === "cancel" &&
                `Cancel invoice ${invoice.invoice_number}? Pending reminder jobs will be cancelled.`}
              {confirmAction === "archive" &&
                `Archive invoice ${invoice.invoice_number}? Scheduled reminders will stop.`}
              {confirmAction === "restore" &&
                `Restore invoice ${invoice.invoice_number} to active invoices?`}
              {confirmAction === "publish" &&
                `Mark draft invoice ${invoice.invoice_number} as active (unpaid) and schedule reminders?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Back</AlertDialogCancel>
            <AlertDialogAction onClick={runLifecycle} disabled={isPending}>
              {isPending ? "Saving..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

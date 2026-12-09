"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarPlus, Check, X } from "lucide-react";
import { toast } from "sonner";
import { formatMinorCurrency } from "@/lib/calculations/currency";
import { updatePromiseStatusAction } from "@/services/promises/actions";
import type { PaymentPromise, SupportedCurrency } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PromiseStatusBadge } from "@/components/layout/status-badge";
import { RecordPromiseDialog } from "@/components/invoices/record-promise-dialog";

export function PromisesPanel({
  invoiceId,
  invoiceNumber,
  currency,
  outstandingMinor,
  canLogPromise,
  todayDate,
  promises,
}: {
  invoiceId: string;
  invoiceNumber: string;
  currency: SupportedCurrency;
  outstandingMinor: number;
  canLogPromise: boolean;
  todayDate: string;
  promises: PaymentPromise[];
}) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const hasMissed = promises.some((p) => p.status === "missed");

  function updateStatus(
    promiseId: string,
    status: "fulfilled" | "cancelled"
  ) {
    startTransition(async () => {
      const res = await updatePromiseStatusAction({ promiseId, status });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        status === "fulfilled" ? "Promise marked fulfilled" : "Promise cancelled"
      );
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Promised Payments ({promises.length})</CardTitle>
        {canLogPromise && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDialogOpen(true)}
          >
            <CalendarPlus className="h-4 w-4" />
            Log promise
          </Button>
        )}
      </CardHeader>

      {hasMissed && (
        <div className="mx-6 mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>
            A promised payment date has passed without full payment. Consider
            sending a polite manual follow-up or reaching out to the client.
          </p>
        </div>
      )}

      {promises.length === 0 ? (
        <CardContent className="text-sm text-slate-500">
          No payment promises logged for this invoice.
        </CardContent>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Promised Date</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Client Response</TableHead>
              <TableHead>Status</TableHead>
              {canLogPromise && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {promises.map((promise) => (
              <TableRow key={promise.id}>
                <TableCell className="tabular-nums">
                  {promise.promised_date}
                </TableCell>
                <TableCell className="tabular-nums font-medium">
                  {formatMinorCurrency(promise.promised_amount_minor, currency)}
                </TableCell>
                <TableCell className="max-w-xs text-slate-600">
                  {promise.client_response || promise.internal_notes || "—"}
                </TableCell>
                <TableCell>
                  <PromiseStatusBadge status={promise.status} />
                </TableCell>
                {canLogPromise && (
                  <TableCell className="text-right">
                    {(promise.status === "pending" ||
                      promise.status === "missed") && (
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          title="Mark fulfilled"
                          disabled={isPending}
                          onClick={() => updateStatus(promise.id, "fulfilled")}
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          title="Cancel promise"
                          disabled={isPending}
                          onClick={() => updateStatus(promise.id, "cancelled")}
                        >
                          <X className="h-3.5 w-3.5 text-slate-500" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <RecordPromiseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        invoiceId={invoiceId}
        invoiceNumber={invoiceNumber}
        currency={currency}
        outstandingMinor={outstandingMinor}
        defaultDate={todayDate}
      />
    </Card>
  );
}

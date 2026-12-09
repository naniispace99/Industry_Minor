"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { minorToMajorString } from "@/lib/calculations/currency";
import {
  paymentPromiseSchema,
  type PaymentPromiseInput,
} from "@/lib/validations/promise";
import { createPaymentPromiseAction } from "@/services/promises/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SupportedCurrency } from "@/types/database";

export function RecordPromiseDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  currency,
  outstandingMinor,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber: string;
  currency: SupportedCurrency;
  outstandingMinor: number;
  defaultDate: string;
}) {
  const router = useRouter();
  const defaultAmount = minorToMajorString(outstandingMinor, currency);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PaymentPromiseInput>({
    resolver: zodResolver(paymentPromiseSchema) as never,
    defaultValues: {
      invoiceId,
      promisedAmount: defaultAmount,
      promisedDate: defaultDate,
      clientResponse: "",
      internalNotes: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        invoiceId,
        promisedAmount: minorToMajorString(outstandingMinor, currency),
        promisedDate: defaultDate,
        clientResponse: "",
        internalNotes: "",
      });
    }
  }, [open, invoiceId, outstandingMinor, currency, defaultDate, reset]);

  async function onSubmit(values: PaymentPromiseInput) {
    const res = await createPaymentPromiseAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success("Payment commitment logged");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log payment promise ({invoiceNumber})</DialogTitle>
          <DialogDescription>
            Record when the client committed to paying. PayPing will flag it in
            your follow-up queue if the date passes unpaid.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prom-amount">Promised amount ({currency}) *</Label>
              <Input
                id="prom-amount"
                inputMode="decimal"
                {...register("promisedAmount")}
              />
              {errors.promisedAmount && (
                <p className="text-xs text-red-600">
                  {errors.promisedAmount.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prom-date">Promised date *</Label>
              <Input
                id="prom-date"
                type="date"
                {...register("promisedDate")}
              />
              {errors.promisedDate && (
                <p className="text-xs text-red-600">
                  {errors.promisedDate.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prom-response">Client response</Label>
            <Textarea
              id="prom-response"
              rows={2}
              placeholder='e.g. "Approved by finance, clearing in Friday batch"'
              {...register("clientResponse")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prom-notes">Internal notes</Label>
            <Textarea
              id="prom-notes"
              rows={2}
              placeholder="Optional follow-up context"
              {...register("internalNotes")}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Save promise
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

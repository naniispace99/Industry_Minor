"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  formatMinorCurrency,
  minorToMajorString,
} from "@/lib/calculations/currency";
import { paymentSchema, type PaymentInput } from "@/lib/validations/payment";
import { recordPaymentAction } from "@/services/payments/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SupportedCurrency } from "@/types/database";

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber: string;
  currency: SupportedCurrency;
  remainingMinor: number;
  defaultDate: string;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  currency,
  remainingMinor,
  defaultDate,
}: RecordPaymentDialogProps) {
  const router = useRouter();
  const fullBalanceStr = minorToMajorString(remainingMinor, currency);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PaymentInput>({
    resolver: zodResolver(paymentSchema) as never,
    defaultValues: {
      invoiceId,
      amount: fullBalanceStr,
      paymentDate: defaultDate,
      paymentMethod: "bank_transfer",
      transactionReference: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        invoiceId,
        amount: minorToMajorString(remainingMinor, currency),
        paymentDate: defaultDate,
        paymentMethod: "bank_transfer",
        transactionReference: "",
        notes: "",
      });
    }
  }, [open, invoiceId, remainingMinor, currency, defaultDate, reset]);

  const method = useWatch({ control, name: "paymentMethod" });

  async function onSubmit(values: PaymentInput) {
    const res = await recordPaymentAction(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success("Payment recorded");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record payment for {invoiceNumber}</DialogTitle>
          <DialogDescription>
            Remaining balance:{" "}
            <span className="font-semibold text-slate-900">
              {formatMinorCurrency(remainingMinor, currency)}
            </span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="pay-amount">Amount received ({currency}) *</Label>
              <button
                type="button"
                onClick={() => setValue("amount", fullBalanceStr)}
                className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
              >
                Fill full balance
              </button>
            </div>
            <Input
              id="pay-amount"
              inputMode="decimal"
              {...register("amount")}
            />
            {errors.amount && (
              <p className="text-xs text-red-600">{errors.amount.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pay-date">Payment date *</Label>
              <Input
                id="pay-date"
                type="date"
                {...register("paymentDate")}
              />
              {errors.paymentDate && (
                <p className="text-xs text-red-600">
                  {errors.paymentDate.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Method *</Label>
              <Select
                value={method}
                onValueChange={(val) =>
                  setValue("paymentMethod", val as PaymentInput["paymentMethod"])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Bank transfer</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-ref">Transaction reference</Label>
            <Input
              id="pay-ref"
              placeholder="UTR / NEFT / Stripe ID"
              {...register("transactionReference")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-notes">Notes</Label>
            <Textarea
              id="pay-notes"
              rows={2}
              placeholder="Optional payment notes"
              {...register("notes")}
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
              Save payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

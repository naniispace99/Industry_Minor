"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  CURRENCY_LIST,
  SUPPORTED_CURRENCIES,
  formatMinorCurrency,
  minorToMajorString,
  parseMajorToMinor,
} from "@/lib/calculations/currency";
import { getLocalDateString } from "@/lib/calculations/invoice-status";
import { addDaysToDateString } from "@/lib/calculations/reminder-schedule";
import {
  invoiceFormSchema,
  type InvoiceFormInput,
} from "@/lib/validations/invoice";
import {
  createInvoiceAction,
  updateInvoiceAction,
} from "@/services/invoices/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Client, Invoice, SupportedCurrency } from "@/types/database";

interface InvoiceFormProps {
  clients: Pick<Client, "id" | "name" | "company_name" | "archived_at">[];
  defaultCurrency: SupportedCurrency;
  timezone: string;
  defaultClientId?: string;
  invoice?: Invoice;
  suggestedNumber?: string;
}

export function InvoiceForm({
  clients,
  defaultCurrency,
  timezone,
  defaultClientId,
  invoice,
  suggestedNumber = "INV-1001",
}: InvoiceFormProps) {
  const router = useRouter();
  const isEditing = Boolean(invoice);
  const today = getLocalDateString(timezone);

  const activeClients = clients.filter((c) => !c.archived_at || c.id === invoice?.client_id);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceFormInput>({
    resolver: zodResolver(invoiceFormSchema) as never,
    defaultValues: {
      invoiceNumber: invoice?.invoice_number ?? suggestedNumber,
      clientId: invoice?.client_id ?? defaultClientId ?? activeClients[0]?.id ?? "",
      title: invoice?.title ?? "",
      description: invoice?.description ?? "",
      issueDate: invoice?.issue_date ?? today,
      dueDate: invoice?.due_date ?? addDaysToDateString(today, 14),
      currency: invoice?.currency ?? defaultCurrency,
      subtotalAmount: invoice
        ? minorToMajorString(invoice.subtotal_minor, invoice.currency)
        : "",
      taxAmount: invoice
        ? minorToMajorString(invoice.tax_minor, invoice.currency)
        : "0",
      notes: invoice?.notes ?? "",
      status: invoice?.status === "draft" ? "draft" : "unpaid",
    },
  });

  const watchedCurrency = (useWatch({ control, name: "currency" }) || defaultCurrency) as SupportedCurrency;
  const watchedSubtotal = useWatch({ control, name: "subtotalAmount" }) || "0";
  const watchedTax = useWatch({ control, name: "taxAmount" }) || "0";
  const watchedClientId = useWatch({ control, name: "clientId" });
  const watchedStatus = useWatch({ control, name: "status" });

  const previewTotal = useMemo(() => {
    try {
      const sub = parseMajorToMinor(watchedSubtotal || "0", watchedCurrency);
      const tax = parseMajorToMinor(watchedTax || "0", watchedCurrency);
      return formatMinorCurrency(Math.max(0, sub + tax), watchedCurrency);
    } catch {
      return "—";
    }
  }, [watchedSubtotal, watchedTax, watchedCurrency]);

  async function onSubmit(values: InvoiceFormInput) {
    const result =
      isEditing && invoice
        ? await updateInvoiceAction(invoice.id, values)
        : await createInvoiceAction(values);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(isEditing ? "Invoice updated" : "Invoice created");
    if (isEditing && invoice) {
      router.push(`/invoices/${invoice.id}`);
    } else if ("invoiceId" in result) {
      router.push(`/invoices/${result.invoiceId}`);
    } else {
      router.push("/invoices");
    }
    router.refresh();
  }

  if (activeClients.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            Add a client before creating an invoice
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Invoices must be linked to an active client in your workspace.
          </p>
          <Button asChild className="mt-4">
            <Link href="/clients">Go to Clients</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Invoice Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="invoiceNumber">Invoice number *</Label>
              <Input
                id="invoiceNumber"
                placeholder="INV-1001"
                {...register("invoiceNumber")}
              />
              {errors.invoiceNumber && (
                <p className="text-xs text-red-600">
                  {errors.invoiceNumber.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Client *</Label>
              <Select
                value={watchedClientId}
                onValueChange={(val) => setValue("clientId", val, { shouldValidate: true })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select client" />
                </SelectTrigger>
                <SelectContent>
                  {activeClients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.name}
                      {client.company_name ? ` (${client.company_name})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.clientId && (
                <p className="text-xs text-red-600">{errors.clientId.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="title">Invoice title / project *</Label>
            <Input
              id="title"
              placeholder="March Retainer — Web Development"
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-red-600">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              rows={2}
              placeholder="Optional scope or milestone details"
              {...register("description")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="issueDate">Issue date *</Label>
              <Input id="issueDate" type="date" {...register("issueDate")} />
              {errors.issueDate && (
                <p className="text-xs text-red-600">
                  {errors.issueDate.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dueDate">Due date *</Label>
              <Input id="dueDate" type="date" {...register("dueDate")} />
              {errors.dueDate && (
                <p className="text-xs text-red-600">{errors.dueDate.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={watchedStatus}
                onValueChange={(val) =>
                  setValue("status", val as "draft" | "unpaid")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unpaid">Active (Unpaid)</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Amount &amp; Currency</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Currency *</Label>
              <Select
                value={watchedCurrency}
                onValueChange={(val) =>
                  setValue("currency", val as SupportedCurrency)
                }
                disabled={Boolean(invoice && invoice.amount_paid_minor > 0)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_LIST.map((code) => (
                    <SelectItem key={code} value={code}>
                      {SUPPORTED_CURRENCIES[code].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="subtotalAmount">Subtotal *</Label>
              <Input
                id="subtotalAmount"
                inputMode="decimal"
                placeholder="25000.00"
                {...register("subtotalAmount")}
              />
              {errors.subtotalAmount && (
                <p className="text-xs text-red-600">
                  {errors.subtotalAmount.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="taxAmount">Tax amount</Label>
              <Input
                id="taxAmount"
                inputMode="decimal"
                placeholder="0.00"
                {...register("taxAmount")}
              />
              {errors.taxAmount && (
                <p className="text-xs text-red-600">
                  {errors.taxAmount.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-sm font-medium text-slate-600">
              Total Invoice Amount
            </span>
            <span className="tabular-nums text-lg font-semibold text-slate-900">
              {previewTotal}
            </span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              rows={2}
              placeholder="Internal notes or payment terms"
              {...register("notes")}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button asChild type="button" variant="outline">
          <Link href={invoice ? `/invoices/${invoice.id}` : "/invoices"}>
            Cancel
          </Link>
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isEditing ? "Save invoice" : "Create invoice"}
        </Button>
      </div>
    </form>
  );
}

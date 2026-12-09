"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { formatMinorCurrency } from "@/lib/calculations/currency";
import type { InvoiceDetailData } from "@/services/invoices/invoice-service";
import type { Client, SupportedCurrency } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  InvoiceStatusBadge,
  PromiseStatusBadge,
} from "@/components/layout/status-badge";
import { InvoiceDetailActions } from "@/components/invoices/invoice-detail-actions";
import { InvoiceForm } from "@/components/invoices/invoice-form";
import { CommunicationTimeline } from "@/components/communication/communication-timeline";
import { AddNoteForm } from "@/components/communication/add-note-form";
import { Button } from "@/components/ui/button";

export function InvoiceDetailView({
  detail,
  clients,
  defaultCurrency,
  timezone,
  todayDate,
  canWrite,
  extraActions,
  promiseSection,
}: {
  detail: InvoiceDetailData;
  clients: Pick<Client, "id" | "name" | "company_name" | "archived_at">[];
  defaultCurrency: SupportedCurrency;
  timezone: string;
  todayDate: string;
  canWrite: boolean;
  extraActions?: React.ReactNode;
  promiseSection?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const { invoice, payments, promises, reminderJobs, events } = detail;

  if (editing) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Edit {invoice.invoice_number}
            </h1>
            <p className="text-sm text-slate-500">{invoice.title}</p>
          </div>
          <Button variant="outline" onClick={() => setEditing(false)}>
            Cancel edit
          </Button>
        </div>

        <InvoiceForm
          clients={clients}
          defaultCurrency={defaultCurrency}
          timezone={timezone}
          invoice={invoice}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/invoices"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to invoices
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {invoice.invoice_number}
            </h1>
            <InvoiceStatusBadge status={invoice.status} />
            {invoice.archived_at && <Badge variant="secondary">Archived</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-600">{invoice.title}</p>
        </div>

        <InvoiceDetailActions
          invoice={invoice}
          canWrite={canWrite}
          todayDate={todayDate}
          onEditClick={() => setEditing(true)}
          extraActions={extraActions}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Amount
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-xl font-semibold text-slate-900">
              {formatMinorCurrency(invoice.total_minor, invoice.currency)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Subtotal{" "}
              {formatMinorCurrency(invoice.subtotal_minor, invoice.currency)} · Tax{" "}
              {formatMinorCurrency(invoice.tax_minor, invoice.currency)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Amount Paid
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-xl font-semibold text-emerald-700">
              {formatMinorCurrency(invoice.amount_paid_minor, invoice.currency)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Outstanding Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-xl font-semibold text-indigo-700">
              {formatMinorCurrency(invoice.outstanding_minor, invoice.currency)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Dates &amp; Client
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <p className="text-slate-600">
              Client:{" "}
              <Link
                href={`/clients/${invoice.client_id}`}
                className="font-medium text-indigo-600 hover:underline"
              >
                {invoice.client.name}
              </Link>
            </p>
            <p className="text-slate-500">Issued: {invoice.issue_date}</p>
            <p className="font-medium text-slate-700">
              Due: {invoice.due_date}
            </p>
          </CardContent>
        </Card>
      </div>

      {(invoice.description || invoice.notes) && (
        <Card>
          <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
            {invoice.description && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Description
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                  {invoice.description}
                </p>
              </div>
            )}
            {invoice.notes && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Notes
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                  {invoice.notes}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Payment History ({payments.length})</CardTitle>
            </CardHeader>
            {payments.length === 0 ? (
              <CardContent className="text-sm text-slate-500">
                No payments recorded for this invoice yet.
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{p.payment_date}</TableCell>
                      <TableCell className="capitalize">
                        {p.payment_method.replace("_", " ")}
                      </TableCell>
                      <TableCell className="text-slate-500">
                        {p.transaction_reference || "—"}
                      </TableCell>
                      <TableCell className="tabular-nums font-medium text-emerald-700">
                        {formatMinorCurrency(p.amount_minor, p.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          {promiseSection ?? (
            <Card>
              <CardHeader>
                <CardTitle>Promised Payments ({promises.length})</CardTitle>
              </CardHeader>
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
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {promises.map((promise) => (
                      <TableRow key={promise.id}>
                        <TableCell>{promise.promised_date}</TableCell>
                        <TableCell className="tabular-nums">
                          {formatMinorCurrency(
                            promise.promised_amount_minor,
                            invoice.currency
                          )}
                        </TableCell>
                        <TableCell className="text-slate-600">
                          {promise.client_response || promise.internal_notes || "—"}
                        </TableCell>
                        <TableCell>
                          <PromiseStatusBadge status={promise.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Scheduled &amp; Sent Reminders ({reminderJobs.length})</CardTitle>
            </CardHeader>
            {reminderJobs.length === 0 ? (
              <CardContent className="text-sm text-slate-500">
                No reminder jobs scheduled for this invoice.
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reminder</TableHead>
                    <TableHead>Scheduled</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reminderJobs.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell className="font-medium capitalize">
                        {job.reminder_type.replaceAll("_", " ")}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {new Date(job.scheduled_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            job.status === "sent"
                              ? "success"
                              : job.status === "failed"
                              ? "destructive"
                              : job.status === "scheduled"
                              ? "default"
                              : "secondary"
                          }
                          className="capitalize"
                        >
                          {job.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Communication Timeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {canWrite && (
              <AddNoteForm
                clientId={invoice.client_id}
                invoiceId={invoice.id}
              />
            )}
            <CommunicationTimeline events={events} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

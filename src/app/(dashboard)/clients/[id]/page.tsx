import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, MapPin, Phone } from "lucide-react";
import {
  canWriteWorkspace,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { getClientDetail } from "@/services/clients/client-service";
import { formatMinorCurrency } from "@/lib/calculations/currency";
import { calculateOutstandingMinor } from "@/lib/calculations/invoice-status";
import type { SupportedCurrency } from "@/types/database";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  InvoiceStatusBadge,
  PromiseStatusBadge,
} from "@/components/layout/status-badge";
import { ClientDetailActions } from "@/components/clients/client-detail-actions";
import { CommunicationTimeline } from "@/components/communication/communication-timeline";
import { AddNoteForm } from "@/components/communication/add-note-form";

export const metadata = {
  title: "Client Details",
};

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireWorkspaceContext();
  const detail = await getClientDetail({
    workspaceId: ctx.workspace.id,
    clientId: id,
    timezone: ctx.workspace.timezone,
  });

  if (!detail) {
    notFound();
  }

  const { client, invoices, payments, promises, events, totalsByCurrency } =
    detail;
  const canWrite = canWriteWorkspace(ctx.role);
  const currencyKeys = Object.keys(totalsByCurrency) as SupportedCurrency[];
  const unpaidInvoices = invoices.filter(
    (inv) =>
      inv.status === "unpaid" ||
      inv.status === "partially_paid" ||
      inv.status === "overdue"
  );
  const paidInvoices = invoices.filter((inv) => inv.status === "paid");

  const sumBucket = (key: "invoicedMinor" | "outstandingMinor" | "overdueMinor" | "paidMinor") => {
    if (currencyKeys.length === 0) {
      return formatMinorCurrency(0, ctx.workspace.currency);
    }
    return currencyKeys
      .map((curr) =>
        formatMinorCurrency(totalsByCurrency[curr][key], curr)
      )
      .join(" · ");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/clients"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to clients
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {client.name}
            </h1>
            {client.archived_at && <Badge variant="secondary">Archived</Badge>}
            {client.reminders_paused && (
              <Badge variant="warning">Reminders paused</Badge>
            )}
          </div>
          {client.company_name && (
            <p className="mt-0.5 text-sm text-slate-500">
              {client.company_name}
            </p>
          )}
        </div>

        <ClientDetailActions client={client} canWrite={canWrite} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Invoiced
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-xl font-semibold text-slate-900">
              {sumBucket("invoicedMinor")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Outstanding
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-xl font-semibold text-indigo-700">
              {sumBucket("outstandingMinor")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Overdue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-xl font-semibold text-red-600">
              {sumBucket("overdueMinor")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Paid / Unpaid Invoices
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-nums text-xl font-semibold text-slate-900">
              {paidInvoices.length} / {unpaidInvoices.length}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 text-slate-400" />
              <span className="break-all text-slate-700">{client.email}</span>
            </div>
            {client.phone && (
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 text-slate-400" />
                <span className="text-slate-700">{client.phone}</span>
              </div>
            )}
            {(client.billing_address || client.country) && (
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
                <span className="whitespace-pre-line text-slate-700">
                  {[client.billing_address, client.country]
                    .filter(Boolean)
                    .join("\n")}
                </span>
              </div>
            )}
            {client.notes && (
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
                <p className="mb-1 font-semibold text-slate-700">Notes</p>
                {client.notes}
              </div>
            )}
            <p className="text-xs text-slate-400">
              Added{" "}
              {new Date(client.created_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <Tabs defaultValue="invoices">
            <TabsList>
              <TabsTrigger value="invoices">
                Invoices ({invoices.length})
              </TabsTrigger>
              <TabsTrigger value="payments">
                Payments ({payments.length})
              </TabsTrigger>
              <TabsTrigger value="promises">
                Promises ({promises.length})
              </TabsTrigger>
              <TabsTrigger value="timeline">
                Communication ({events.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="invoices">
              <Card>
                {invoices.length === 0 ? (
                  <CardContent className="py-8 text-center text-sm text-slate-500">
                    No invoices for this client yet.
                  </CardContent>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Balance</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invoices.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell>
                            <Link
                              href={`/invoices/${inv.id}`}
                              className="font-medium text-indigo-600 hover:underline"
                            >
                              {inv.invoice_number}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {inv.title}
                            </p>
                          </TableCell>
                          <TableCell>{inv.due_date}</TableCell>
                          <TableCell className="tabular-nums">
                            {formatMinorCurrency(inv.total_minor, inv.currency)}
                          </TableCell>
                          <TableCell className="tabular-nums font-medium">
                            {formatMinorCurrency(
                              calculateOutstandingMinor(
                                inv.total_minor,
                                inv.amount_paid_minor
                              ),
                              inv.currency
                            )}
                          </TableCell>
                          <TableCell>
                            <InvoiceStatusBadge status={inv.status} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="payments">
              <Card>
                {payments.length === 0 ? (
                  <CardContent className="py-8 text-center text-sm text-slate-500">
                    No payments recorded yet.
                  </CardContent>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead>Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell>{payment.payment_date}</TableCell>
                          <TableCell>
                            <Link
                              href={`/invoices/${payment.invoice_id}`}
                              className="font-medium text-indigo-600 hover:underline"
                            >
                              {payment.invoice_number ?? "Invoice"}
                            </Link>
                          </TableCell>
                          <TableCell className="capitalize">
                            {payment.payment_method.replace("_", " ")}
                          </TableCell>
                          <TableCell className="text-slate-500">
                            {payment.transaction_reference || "—"}
                          </TableCell>
                          <TableCell className="tabular-nums font-medium text-emerald-700">
                            {formatMinorCurrency(
                              payment.amount_minor,
                              payment.currency
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="promises">
              <Card>
                {promises.length === 0 ? (
                  <CardContent className="py-8 text-center text-sm text-slate-500">
                    No promised payment dates recorded.
                  </CardContent>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Promised Date</TableHead>
                        <TableHead>Client Response</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {promises.map((promise) => (
                        <TableRow key={promise.id}>
                          <TableCell>{promise.promised_date}</TableCell>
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
            </TabsContent>

            <TabsContent value="timeline">
              <Card>
                <CardContent className="space-y-5 pt-6">
                  {canWrite && <AddNoteForm clientId={client.id} />}
                  <CommunicationTimeline events={events} />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

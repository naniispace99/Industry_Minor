"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bell, CheckCircle2, Mail, XCircle } from "lucide-react";
import { toast } from "sonner";
import { formatMinorCurrency } from "@/lib/calculations/currency";
import { calculateOutstandingMinor } from "@/lib/calculations/invoice-status";
import {
  cancelReminderJobAction,
  sendManualReminderAction,
} from "@/services/reminders/actions";
import type { ReminderJobWithDetails } from "@/services/reminders/reminder-service";
import type { DashboardPromiseItem } from "@/services/dashboard/dashboard-service";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/layout/empty-state";
import { PromiseStatusBadge } from "@/components/layout/status-badge";

export function RemindersDashboard({
  jobs,
  missedPromises,
  automationEnabled,
  canWrite,
}: {
  jobs: ReminderJobWithDetails[];
  missedPromises: DashboardPromiseItem[];
  automationEnabled: boolean;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);

  const scheduled = jobs.filter((j) => j.status === "scheduled");
  const sent = jobs.filter((j) => j.status === "sent");
  const attention = jobs.filter(
    (j) => j.status === "failed" || j.status === "skipped" || j.status === "cancelled"
  );

  function handleCancel(jobId: string) {
    setActiveId(jobId);
    startTransition(async () => {
      const res = await cancelReminderJobAction(jobId);
      if (!res.ok) toast.error(res.error);
      else {
        toast.success("Reminder cancelled");
        router.refresh();
      }
      setActiveId(null);
    });
  }

  function handleManualSend(invoiceId: string) {
    setActiveId(invoiceId);
    startTransition(async () => {
      const res = await sendManualReminderAction(invoiceId);
      if (!res.ok) toast.error(res.error);
      else {
        toast.success("Follow-up reminder sent");
        router.refresh();
      }
      setActiveId(null);
    });
  }

  return (
    <div className="space-y-6">
      {!automationEnabled && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-amber-950">
              Automated email reminders are currently paused
            </p>
            <p className="text-xs text-amber-800">
              Scheduled jobs will be skipped until you enable automation in
              Reminder Settings.
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/settings/reminders">Configure reminders</Link>
          </Button>
        </div>
      )}

      {missedPromises.length > 0 && (
        <Card className="border-red-200 bg-red-50/30">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <CardTitle className="text-red-950">
                Follow-up Queue: Missed Payment Promises ({missedPromises.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-xs text-red-800">
              These promised payment dates have passed without full payment.
              Review and follow up manually as needed.
            </p>
            <div className="space-y-2.5">
              {missedPromises.map((prom) => (
                <div
                  key={prom.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-red-200/80 bg-white p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/invoices/${prom.invoice_id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {prom.invoice?.invoice_number} · {prom.invoice?.client.name}
                      </Link>
                      <PromiseStatusBadge status={prom.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Promised{" "}
                      {prom.invoice
                        ? formatMinorCurrency(
                            prom.promised_amount_minor,
                            prom.invoice.currency
                          )
                        : ""}{" "}
                      by {prom.promised_date}
                    </p>
                  </div>
                  {canWrite && (
                    <div className="flex items-center gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/invoices/${prom.invoice_id}`}>
                          Review invoice
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        disabled={isPending && activeId === prom.invoice_id}
                        onClick={() => handleManualSend(prom.invoice_id)}
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Send follow-up
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="scheduled">
        <TabsList>
          <TabsTrigger value="scheduled">
            Scheduled ({scheduled.length})
          </TabsTrigger>
          <TabsTrigger value="sent">Sent ({sent.length})</TabsTrigger>
          <TabsTrigger value="other">
            Failed / Skipped ({attention.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="scheduled">
          {scheduled.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No upcoming reminders scheduled"
              description="Reminders are automatically queued when you create active unpaid invoices with automation enabled."
              action={
                <Button asChild variant="outline">
                  <Link href="/settings/reminders">Reminder settings</Link>
                </Button>
              }
            />
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Reminder Stage</TableHead>
                    <TableHead>Scheduled For</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scheduled.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>
                        {job.invoice ? (
                          <Link
                            href={`/invoices/${job.invoice.id}`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            {job.invoice.invoice_number}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-900">
                          {job.invoice?.client.name ?? "—"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {job.invoice?.client.email}
                        </p>
                      </TableCell>
                      <TableCell className="capitalize">
                        {job.reminder_type.replaceAll("_", " ")}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {new Date(job.scheduled_at).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell className="tabular-nums font-medium">
                        {job.invoice
                          ? formatMinorCurrency(
                              calculateOutstandingMinor(
                                job.invoice.total_minor,
                                job.invoice.amount_paid_minor
                              ),
                              job.invoice.currency
                            )
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {canWrite && (
                          <div className="flex justify-end gap-2">
                            {job.invoice && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isPending && activeId === job.invoice.id}
                                onClick={() => handleManualSend(job.invoice!.id)}
                              >
                                Send now
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isPending && activeId === job.id}
                              onClick={() => handleCancel(job.id)}
                            >
                              Cancel
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="sent">
          {sent.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No reminders sent yet"
              description="Sent automated and manual reminders will appear here with timestamps and delivery status."
            />
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Sent At</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sent.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>
                        {job.invoice ? (
                          <Link
                            href={`/invoices/${job.invoice.id}`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            {job.invoice.invoice_number}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>{job.invoice?.client.name ?? "—"}</TableCell>
                      <TableCell className="capitalize">
                        {job.reminder_type.replaceAll("_", " ")}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {job.sent_at
                          ? new Date(job.sent_at).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="success">Sent</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="other">
          {attention.length === 0 ? (
            <EmptyState
              icon={XCircle}
              title="No failed or skipped reminders"
              description="Any failed deliveries or automatically skipped reminders will show up here for inspection."
            />
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attention.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>
                        {job.invoice ? (
                          <Link
                            href={`/invoices/${job.invoice.id}`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            {job.invoice.invoice_number}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="capitalize">
                        {job.reminder_type.replaceAll("_", " ")}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            job.status === "failed" ? "destructive" : "secondary"
                          }
                          className="capitalize"
                        >
                          {job.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-md text-xs text-slate-600">
                        {job.last_error || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { renderReminderEmail } from "@/lib/email/template";
import { updateReminderSettingsAction } from "@/services/reminders/actions";
import type {
  ReminderEmailTemplate,
  ReminderScheduleStep,
  ReminderSettings,
  SupportedCurrency,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ReminderSettingsForm({
  settings,
  workspaceName,
  workspaceEmail,
  workspaceCurrency,
  initialPaymentInstructions,
  canManage,
}: {
  settings: ReminderSettings;
  workspaceName: string;
  workspaceEmail: string | null;
  workspaceCurrency: SupportedCurrency;
  initialPaymentInstructions: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [enabled, setEnabled] = useState(settings.enabled);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [schedule, setSchedule] = useState<ReminderScheduleStep[]>(
    settings.reminder_schedule
  );
  const [template, setTemplate] = useState<ReminderEmailTemplate>(
    settings.email_template
  );
  const [paymentInstructions, setPaymentInstructions] = useState(
    initialPaymentInstructions
  );

  const preview = useMemo(
    () =>
      renderReminderEmail(template, {
        clientName: "Priya Sharma",
        invoiceNumber: "INV-1042",
        outstandingMinor: 4500000,
        currency: workspaceCurrency,
        dueDate: "2026-12-20",
        workspaceName,
        workspaceEmail,
        paymentInstructions,
      }),
    [template, workspaceCurrency, workspaceName, workspaceEmail, paymentInstructions]
  );

  function toggleStep(index: number) {
    setSchedule((prev) =>
      prev.map((step, i) =>
        i === index ? { ...step, enabled: !step.enabled } : step
      )
    );
  }

  function updateStepOffset(index: number, offset: number) {
    setSchedule((prev) =>
      prev.map((step, i) =>
        i === index ? { ...step, offset_days: offset } : step
      )
    );
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateReminderSettingsAction({
        enabled,
        timezone,
        paymentInstructions,
        reminderSchedule: schedule,
        emailTemplate: template,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success("Reminder settings saved");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Automation &amp; Schedule</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Automated email reminders
                </p>
                <p className="text-xs text-slate-500">
                  Send scheduled polite reminders for unpaid invoices.
                </p>
              </div>
              <Switch
                checked={enabled}
                onCheckedChange={setEnabled}
                disabled={!canManage}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rem-tz">Workspace timezone</Label>
              <Input
                id="rem-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                disabled={!canManage}
                placeholder="Asia/Kolkata"
              />
            </div>

            <div className="space-y-2.5">
              <Label>Reminder sequence (days relative to due date)</Label>
              {schedule.map((step, idx) => (
                <div
                  key={step.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={step.enabled}
                      onCheckedChange={() => toggleStep(idx)}
                      disabled={!canManage}
                    />
                    <span className="text-sm text-slate-800">{step.label}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      className="h-8 w-20 text-right tabular-nums"
                      value={step.offset_days}
                      disabled={!canManage}
                      onChange={(e) =>
                        updateStepOffset(idx, Number(e.target.value || 0))
                      }
                    />
                    <span className="text-xs text-slate-500">days</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Email Template &amp; Payment Instructions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-slate-500">
              Available placeholders:{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                {"{{client_name}}"}
              </code>
              ,{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                {"{{invoice_number}}"}
              </code>
              ,{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                {"{{outstanding_amount}}"}
              </code>
              ,{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                {"{{due_date}}"}
              </code>
              ,{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                {"{{workspace_name}}"}
              </code>
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-subject">Email subject</Label>
              <Input
                id="tpl-subject"
                value={template.subject}
                disabled={!canManage}
                onChange={(e) =>
                  setTemplate((t) => ({ ...t, subject: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-greeting">Greeting</Label>
              <Input
                id="tpl-greeting"
                value={template.greeting}
                disabled={!canManage}
                onChange={(e) =>
                  setTemplate((t) => ({ ...t, greeting: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-body">Message body</Label>
              <Textarea
                id="tpl-body"
                rows={4}
                value={template.body}
                disabled={!canManage}
                onChange={(e) =>
                  setTemplate((t) => ({ ...t, body: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-closing">Sign-off</Label>
              <Textarea
                id="tpl-closing"
                rows={2}
                value={template.closing}
                disabled={!canManage}
                onChange={(e) =>
                  setTemplate((t) => ({ ...t, closing: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-instructions">
                Payment instructions (included in every reminder)
              </Label>
              <Textarea
                id="pay-instructions"
                rows={3}
                disabled={!canManage}
                placeholder="Bank transfer / UPI ID / NEFT details"
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
              />
            </div>

            {canManage && (
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={isPending}>
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save reminder settings
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Live Email Preview */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-indigo-600" />
              <CardTitle>Live Email Preview</CardTitle>
            </div>
            <span className="text-xs text-slate-500">Sample invoice data</span>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
              <span className="font-semibold text-slate-500">Subject: </span>
              <span className="font-medium text-slate-900">
                {preview.subject}
              </span>
            </div>
            <div
              className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2"
              dangerouslySetInnerHTML={{ __html: preview.html }}
            />
          </CardContent>
        </Card>
      </div>
    </form>
  );
}

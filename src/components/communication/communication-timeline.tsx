import {
  Bell,
  CheckCircle2,
  Clock,
  CreditCard,
  Mail,
  MailCheck,
  MailWarning,
  MailOpen,
  MessageSquare,
  AlertTriangle,
} from "lucide-react";
import type { CommunicationEvent, CommunicationEventType } from "@/types/database";

const EVENT_META: Record<
  CommunicationEventType,
  { label: string; icon: typeof Mail; tone: string }
> = {
  email_scheduled: {
    label: "Reminder Scheduled",
    icon: Clock,
    tone: "bg-slate-100 text-slate-600",
  },
  email_sent: {
    label: "Reminder Sent",
    icon: Mail,
    tone: "bg-indigo-50 text-indigo-600",
  },
  email_failed: {
    label: "Delivery Failed",
    icon: MailWarning,
    tone: "bg-red-50 text-red-600",
  },
  email_delivered: {
    label: "Delivered",
    icon: MailCheck,
    tone: "bg-emerald-50 text-emerald-600",
  },
  email_bounced: {
    label: "Bounced",
    icon: MailWarning,
    tone: "bg-red-50 text-red-600",
  },
  email_opened: {
    label: "Opened",
    icon: MailOpen,
    tone: "bg-blue-50 text-blue-600",
  },
  manual_reminder: {
    label: "Manual Reminder",
    icon: Bell,
    tone: "bg-indigo-50 text-indigo-600",
  },
  payment_promise: {
    label: "Payment Promised",
    icon: Clock,
    tone: "bg-amber-50 text-amber-600",
  },
  promise_missed: {
    label: "Promise Missed",
    icon: AlertTriangle,
    tone: "bg-red-50 text-red-600",
  },
  promise_fulfilled: {
    label: "Promise Fulfilled",
    icon: CheckCircle2,
    tone: "bg-emerald-50 text-emerald-600",
  },
  payment_recorded: {
    label: "Payment Recorded",
    icon: CreditCard,
    tone: "bg-emerald-50 text-emerald-600",
  },
  internal_note: {
    label: "Internal Note",
    icon: MessageSquare,
    tone: "bg-slate-100 text-slate-700",
  },
};

export function CommunicationTimeline({
  events,
  emptyMessage = "No communication or payment activity recorded yet.",
}: {
  events: CommunicationEvent[];
  emptyMessage?: string;
}) {
  if (events.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-slate-500">{emptyMessage}</p>
    );
  }

  return (
    <ol className="space-y-4">
      {events.map((event) => {
        const meta = EVENT_META[event.event_type] ?? EVENT_META.internal_note;
        const Icon = meta.icon;
        const formattedTime = new Date(event.created_at).toLocaleString(
          "en-US",
          {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }
        );

        return (
          <li key={event.id} className="flex gap-3">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${meta.tone}`}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900">
                  {meta.label}
                </p>
                <time className="text-xs text-slate-400">{formattedTime}</time>
              </div>
              <p className="mt-0.5 text-sm text-slate-600">
                {event.description}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

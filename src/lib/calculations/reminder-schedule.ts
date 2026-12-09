import type { InvoiceStatus, ReminderScheduleStep } from "@/types/database";
import { getLocalDateString } from "@/lib/calculations/invoice-status";

export interface PlannedReminderJob {
  reminder_type: string;
  scheduled_date: string; // YYYY-MM-DD in workspace timezone
  scheduled_at: string; // UTC ISO timestamp (09:00 local approximated or exact offset)
  idempotency_key: string;
}

/**
 * Adds whole days to a YYYY-MM-DD calendar date in UTC to avoid DST shifts.
 */
export function addDaysToDateString(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes a UTC ISO timestamp corresponding to 09:00 AM in the target IANA timezone
 * for a given calendar YYYY-MM-DD date.
 */
export function localMorningToUtcIso(
  dateStr: string,
  timezone: string,
  hour = 9
): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const approxUtc = new Date(Date.UTC(y, m - 1, d, hour, 0, 0));

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(approxUtc);

    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? "0");
    const tzAsUtc = Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour") % 24,
      get("minute"),
      0
    );
    const offsetMs = tzAsUtc - approxUtc.getTime();
    return new Date(approxUtc.getTime() - offsetMs).toISOString();
  } catch {
    return approxUtc.toISOString();
  }
}

export function buildPlannedReminderJobs(params: {
  invoiceId: string;
  dueDate: string;
  invoiceStatus: InvoiceStatus;
  schedule: ReminderScheduleStep[];
  timezone: string;
  now?: Date;
}): PlannedReminderJob[] {
  const { invoiceId, dueDate, invoiceStatus, schedule, timezone, now = new Date() } =
    params;

  if (
    invoiceStatus === "draft" ||
    invoiceStatus === "paid" ||
    invoiceStatus === "cancelled"
  ) {
    return [];
  }

  const todayLocal = getLocalDateString(timezone, now);

  return schedule
    .filter((step) => step.enabled)
    .map((step) => {
      const scheduledDate = addDaysToDateString(dueDate, step.offset_days);
      return {
        reminder_type: step.key,
        scheduled_date: scheduledDate,
        scheduled_at: localMorningToUtcIso(scheduledDate, timezone, 9),
        idempotency_key: `${invoiceId}:${step.key}:${scheduledDate}`,
      };
    })
    .filter((job) => job.scheduled_date >= todayLocal);
}

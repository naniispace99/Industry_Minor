import { describe, expect, it } from "vitest";
import {
  addDaysToDateString,
  buildPlannedReminderJobs,
} from "@/lib/calculations/reminder-schedule";
import { canAddClient, canCreateInvoice } from "@/services/billing/plan-limits";
import type { ReminderScheduleStep } from "@/types/database";

const DEFAULT_SCHEDULE: ReminderScheduleStep[] = [
  { key: "before_due_3", offset_days: -3, label: "3 days before", enabled: true },
  { key: "on_due_0", offset_days: 0, label: "On due date", enabled: true },
  { key: "after_due_3", offset_days: 3, label: "3 days after", enabled: true },
  { key: "after_due_7", offset_days: 7, label: "7 days after", enabled: false },
];

describe("reminder scheduling", () => {
  it("adds calendar days safely across month/year boundaries", () => {
    expect(addDaysToDateString("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDaysToDateString("2026-03-02", -3)).toBe("2026-02-27");
  });

  it("builds idempotent future jobs for active unpaid invoices", () => {
    const jobs = buildPlannedReminderJobs({
      invoiceId: "inv-123",
      dueDate: "2026-12-20",
      invoiceStatus: "unpaid",
      schedule: DEFAULT_SCHEDULE,
      timezone: "Asia/Kolkata",
      now: new Date("2026-12-18T10:00:00Z"),
    });

    // before_due_3 (2026-12-17) is in the past, after_due_7 is disabled -> 2 jobs
    expect(jobs.map((j) => j.reminder_type)).toEqual(["on_due_0", "after_due_3"]);
    expect(jobs[0].idempotency_key).toBe("inv-123:on_due_0:2026-12-20");
    expect(jobs[1].idempotency_key).toBe("inv-123:after_due_3:2026-12-23");
  });

  it("skips reminder scheduling for paid, draft, and cancelled invoices", () => {
    for (const status of ["draft", "paid", "cancelled"] as const) {
      expect(
        buildPlannedReminderJobs({
          invoiceId: "inv-123",
          dueDate: "2026-12-25",
          invoiceStatus: status,
          schedule: DEFAULT_SCHEDULE,
          timezone: "UTC",
          now: new Date("2026-12-06T00:00:00Z"),
        })
      ).toEqual([]);
    }
  });
});

describe("subscription plan limits", () => {
  it("enforces free plan client and invoice caps", () => {
    expect(
      canAddClient({ plan: "free", status: "active", currentActiveClients: 4 }).allowed
    ).toBe(true);
    expect(
      canAddClient({ plan: "free", status: "active", currentActiveClients: 5 }).allowed
    ).toBe(false);
    expect(
      canCreateInvoice({ plan: "free", status: "active", currentInvoiceCount: 10 }).allowed
    ).toBe(false);
    expect(
      canCreateInvoice({ plan: "agency", status: "active", currentInvoiceCount: 500 }).allowed
    ).toBe(true);
  });
});

import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock Resend sender before importing processor
vi.mock("@/lib/email/resend", () => ({
  sendViaResend: vi.fn(async () => ({ ok: true, messageId: "re_msg_123" })),
}));

import { processScheduledReminderJob } from "@/services/reminders/reminder-service";
import { sendViaResend } from "@/lib/email/resend";
import { GET as cronGet } from "@/app/api/cron/reminders/route";
import { POST as webhookPost } from "@/app/api/webhooks/resend/route";

function createMockSupabase(scenario: {
  claimResult: Record<string, unknown> | null;
  invoice: Record<string, unknown> | null;
  workspace: Record<string, unknown> | null;
  settings: Record<string, unknown> | null;
}) {
  const updates: Array<{ table: string; payload: unknown }> = [];
  const inserts: Array<{ table: string; payload: unknown }> = [];

  const from = (table: string) => {
    const chain: Record<string, unknown> = {};
    let mode: "select" | "update" | "insert" = "select";

    chain.select = () => chain;
    chain.eq = () => chain;
    chain.update = (payload: unknown) => {
      mode = "update";
      updates.push({ table, payload });
      return chain;
    };
    chain.insert = async (payload: unknown) => {
      mode = "insert";
      inserts.push({ table, payload });
      return { data: null, error: null };
    };
    chain.maybeSingle = async () => {
      if (table === "reminder_jobs" && mode === "update") {
        return { data: scenario.claimResult, error: null };
      }
      if (table === "invoices") return { data: scenario.invoice, error: null };
      if (table === "workspaces") return { data: scenario.workspace, error: null };
      if (table === "reminder_settings") return { data: scenario.settings, error: null };
      return { data: null, error: null };
    };

    return chain;
  };

  return { supabase: { from } as never, updates, inserts };
}

describe("reminder processor & API route security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("skips already-claimed jobs (idempotency guard)", async () => {
    const { supabase } = createMockSupabase({
      claimResult: null,
      invoice: null,
      workspace: null,
      settings: null,
    });

    const result = await processScheduledReminderJob({
      supabase,
      jobId: "job-1",
    });

    expect(result).toBe("skipped");
    expect(sendViaResend).not.toHaveBeenCalled();
  });

  it("skips paid invoices and never sends email", async () => {
    const { supabase, updates } = createMockSupabase({
      claimResult: {
        id: "job-1",
        workspace_id: "ws-1",
        invoice_id: "inv-1",
        reminder_type: "on_due_0",
        idempotency_key: "inv-1:on_due_0:2026-12-06",
        attempts: 0,
      },
      invoice: {
        id: "inv-1",
        invoice_number: "INV-1001",
        status: "paid",
        total_minor: 10000,
        amount_paid_minor: 10000,
        due_date: "2026-12-06",
        currency: "INR",
        archived_at: null,
        client: {
          id: "cli-1",
          name: "Priya",
          email: "priya@example.com",
          reminders_paused: false,
          archived_at: null,
        },
      },
      workspace: {
        id: "ws-1",
        name: "Studio",
        business_email: "billing@studio.in",
        timezone: "Asia/Kolkata",
        payment_instructions: null,
      },
      settings: {
        enabled: true,
        email_template: {
          subject: "Reminder {{invoice_number}}",
          greeting: "Hi {{client_name}},",
          body: "Please pay {{outstanding_amount}}.",
          closing: "Thanks, {{workspace_name}}",
        },
      },
    });

    const result = await processScheduledReminderJob({
      supabase,
      jobId: "job-1",
    });

    expect(result).toBe("skipped");
    expect(sendViaResend).not.toHaveBeenCalled();
    expect(updates.some((u) => (u.payload as { status?: string }).status === "skipped")).toBe(true);
  });

  it("sends unpaid invoice reminder and logs communication event", async () => {
    const { supabase, updates, inserts } = createMockSupabase({
      claimResult: {
        id: "job-2",
        workspace_id: "ws-1",
        invoice_id: "inv-2",
        reminder_type: "after_due_3",
        idempotency_key: "inv-2:after_due_3:2026-12-06",
        attempts: 0,
      },
      invoice: {
        id: "inv-2",
        invoice_number: "INV-1002",
        status: "unpaid",
        total_minor: 25000,
        amount_paid_minor: 5000,
        due_date: "2026-12-03",
        currency: "USD",
        archived_at: null,
        client: {
          id: "cli-2",
          name: "Alex",
          email: "alex@client.com",
          reminders_paused: false,
          archived_at: null,
        },
      },
      workspace: {
        id: "ws-1",
        name: "PixelCraft",
        business_email: "billing@pixelcraft.in",
        timezone: "UTC",
        payment_instructions: "ACH Routing 123",
      },
      settings: {
        enabled: true,
        email_template: {
          subject: "Reminder {{invoice_number}}",
          greeting: "Hi {{client_name}},",
          body: "Outstanding: {{outstanding_amount}}.",
          closing: "Thanks, {{workspace_name}}",
        },
      },
    });

    const result = await processScheduledReminderJob({
      supabase,
      jobId: "job-2",
    });

    expect(result).toBe("sent");
    expect(sendViaResend).toHaveBeenCalledTimes(1);
    expect(sendViaResend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "alex@client.com",
        idempotencyKey: "inv-2:after_due_3:2026-12-06",
        subject: "Reminder INV-1002",
      })
    );
    expect(updates.some((u) => (u.payload as { status?: string }).status === "sent")).toBe(true);
    expect(inserts).toHaveLength(1);
    expect(inserts[0].table).toBe("communication_events");
  });

  it("rejects unauthorized cron requests with 401", async () => {
    const prevSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-cron-secret";
    try {
      const req = new NextRequest("http://localhost:3000/api/cron/reminders", {
        headers: { authorization: "Bearer wrong-secret" },
      });
      const res = await cronGet(req);
      expect(res.status).toBe(401);
    } finally {
      process.env.CRON_SECRET = prevSecret;
    }
  });

  it("rejects resend webhook requests missing Svix headers", async () => {
    const prevSecret = process.env.RESEND_WEBHOOK_SECRET;
    process.env.RESEND_WEBHOOK_SECRET = "whsec_test_secret";
    try {
      const req = new NextRequest("http://localhost:3000/api/webhooks/resend", {
        method: "POST",
        body: JSON.stringify({ type: "email.delivered" }),
      });
      const res = await webhookPost(req);
      expect(res.status).toBe(400);
    } finally {
      process.env.RESEND_WEBHOOK_SECRET = prevSecret;
    }
  });
});

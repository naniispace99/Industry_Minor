import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyCronAuthorization } from "@/lib/permissions/cron-auth";
import { processScheduledReminderJob } from "@/services/reminders/reminder-service";
import { getLocalDateString } from "@/lib/calculations/invoice-status";

export const dynamic = "force-dynamic";

async function handleCron(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured on the server" },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (!verifyCronAuthorization(authHeader, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const nowIso = new Date().toISOString();

  // 1. Process due scheduled reminder jobs
  const { data: dueJobs, error: fetchError } = await supabase
    .from("reminder_jobs")
    .select("id")
    .eq("status", "scheduled")
    .lte("scheduled_at", nowIso)
    .order("scheduled_at", { ascending: true })
    .limit(100);

  if (fetchError) {
    return NextResponse.json(
      { error: "Failed to query scheduled reminders" },
      { status: 500 }
    );
  }

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const job of dueJobs ?? []) {
    const result = await processScheduledReminderJob({
      supabase,
      jobId: job.id,
    });
    if (result === "sent") sent += 1;
    else if (result === "skipped") skipped += 1;
    else failed += 1;
  }

  // 2. Detect missed payment promises across workspaces (never auto-escalates by email)
  const { data: pendingPromises } = await supabase
    .from("payment_promises")
    .select("id, workspace_id, invoice_id, promised_date, invoice:invoices(client_id, invoice_number, status), workspace:workspaces(timezone)")
    .eq("status", "pending")
    .limit(200);

  let promisesMarkedMissed = 0;
  for (const row of pendingPromises ?? []) {
    const wsTz =
      (row.workspace as unknown as { timezone?: string } | null)?.timezone ??
      "UTC";
    const inv = row.invoice as unknown as {
      client_id: string;
      invoice_number: string;
      status: string;
    } | null;

    if (!inv || inv.status === "paid" || inv.status === "cancelled") {
      continue;
    }

    const localToday = getLocalDateString(wsTz);
    if (row.promised_date < localToday) {
      const { data: updated } = await supabase
        .from("payment_promises")
        .update({ status: "missed" })
        .eq("id", row.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (updated) {
        promisesMarkedMissed += 1;
        await supabase.from("communication_events").insert({
          workspace_id: row.workspace_id,
          client_id: inv.client_id,
          invoice_id: row.invoice_id,
          event_type: "promise_missed",
          description: `Promised payment date (${row.promised_date}) for ${inv.invoice_number} passed without settlement.`,
          metadata: { payment_promise_id: row.id },
        });
      }
    }
  }

  return NextResponse.json({
    ok: true,
    processed: (dueJobs ?? []).length,
    sent,
    skipped,
    failed,
    promisesMarkedMissed,
  });
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}

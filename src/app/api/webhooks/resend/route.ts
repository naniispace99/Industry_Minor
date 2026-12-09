import { NextResponse, type NextRequest } from "next/server";
import { Webhook } from "svix";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CommunicationEventType } from "@/types/database";

export const dynamic = "force-dynamic";

interface ResendWebhookPayload {
  type: string;
  data?: {
    email_id?: string;
    to?: string[];
  };
}

const RESEND_EVENT_MAP: Record<string, CommunicationEventType | undefined> = {
  "email.delivered": "email_delivered",
  "email.bounced": "email_bounced",
  "email.complained": "email_failed",
  "email.delivery_delayed": "email_failed",
  "email.opened": "email_opened",
};

export async function POST(request: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "RESEND_WEBHOOK_SECRET is not configured" },
      { status: 500 }
    );
  }

  const svixId = request.headers.get("svix-id");
  const svixTimestamp = request.headers.get("svix-timestamp");
  const svixSignature = request.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json(
      { error: "Missing webhook signature headers" },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  let event: ResendWebhookPayload;

  try {
    const wh = new Webhook(secret);
    wh.verify(rawBody, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    });
    event = JSON.parse(rawBody) as ResendWebhookPayload;
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 401 }
    );
  }

  const mappedEventType = RESEND_EVENT_MAP[event.type];
  const emailId = event.data?.email_id;

  if (!mappedEventType || !emailId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const supabase = createAdminClient();
  const { data: job } = await supabase
    .from("reminder_jobs")
    .select("id, workspace_id, invoice_id, invoice:invoices(client_id, invoice_number)")
    .eq("provider_message_id", emailId)
    .maybeSingle();

  if (!job) {
    return NextResponse.json({ ok: true, unmatched: true });
  }

  const inv = job.invoice as unknown as {
    client_id: string;
    invoice_number: string;
  } | null;

  if (!inv) {
    return NextResponse.json({ ok: true, unmatched: true });
  }

  const descriptions: Record<string, string> = {
    email_delivered: `Reminder email for ${inv.invoice_number} was delivered to recipient mail server.`,
    email_bounced: `Reminder email for ${inv.invoice_number} bounced. Check client email address.`,
    email_failed: `Reminder email for ${inv.invoice_number} reported a delivery issue (${event.type}).`,
    email_opened: `Reminder email for ${inv.invoice_number} registered an open event.`,
  };

  await supabase.from("communication_events").insert({
    workspace_id: job.workspace_id,
    client_id: inv.client_id,
    invoice_id: job.invoice_id,
    event_type: mappedEventType,
    description: descriptions[mappedEventType] ?? `Email event: ${event.type}`,
    metadata: {
      provider_message_id: emailId,
      svix_id: svixId,
      raw_type: event.type,
    },
  });

  return NextResponse.json({ ok: true });
}

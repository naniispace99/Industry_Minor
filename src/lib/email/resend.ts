import { Resend } from "resend";

export interface SendEmailPayload {
  to: string;
  replyTo?: string | null;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
}

export async function sendViaResend(
  payload: SendEmailPayload
): Promise<{ ok: true; messageId: string } | { ok: false; error: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !fromEmail) {
    return {
      ok: false,
      error:
        "Email service is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in environment variables.",
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send(
      {
        from: fromEmail,
        to: [payload.to],
        replyTo: payload.replyTo || undefined,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      },
      {
        idempotencyKey: payload.idempotencyKey,
      }
    );

    if (error || !data?.id) {
      return {
        ok: false,
        error: error?.message ?? "Resend rejected the email request.",
      };
    }

    return { ok: true, messageId: data.id };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Unexpected error sending email via Resend.",
    };
  }
}

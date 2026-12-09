import { formatMinorCurrency } from "@/lib/calculations/currency";
import type { ReminderEmailTemplate, SupportedCurrency } from "@/types/database";

export interface ReminderTemplateContext {
  clientName: string;
  invoiceNumber: string;
  outstandingMinor: number;
  currency: SupportedCurrency;
  dueDate: string;
  workspaceName: string;
  workspaceEmail?: string | null;
  paymentInstructions?: string | null;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function interpolate(
  text: string,
  vars: Record<string, string>
): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}

export function renderReminderEmail(
  template: ReminderEmailTemplate,
  context: ReminderTemplateContext
): { subject: string; text: string; html: string } {
  const outstandingAmount = formatMinorCurrency(
    context.outstandingMinor,
    context.currency
  );

  const vars: Record<string, string> = {
    client_name: context.clientName,
    invoice_number: context.invoiceNumber,
    outstanding_amount: outstandingAmount,
    due_date: context.dueDate,
    workspace_name: context.workspaceName,
    payment_instructions: context.paymentInstructions?.trim() || "",
  };

  const subject = interpolate(template.subject, vars).trim();
  const greeting = interpolate(template.greeting, vars).trim();
  const body = interpolate(template.body, vars).trim();
  const closing = interpolate(template.closing, vars).trim();
  const instructions = context.paymentInstructions?.trim();

  const textParts = [
    greeting,
    "",
    body,
    "",
    `Invoice: ${context.invoiceNumber}`,
    `Outstanding Amount: ${outstandingAmount}`,
    `Due Date: ${context.dueDate}`,
  ];

  if (instructions) {
    textParts.push("", "Payment Instructions:", instructions);
  }

  textParts.push("", closing);
  if (context.workspaceEmail) {
    textParts.push(`Contact: ${context.workspaceEmail}`);
  }

  const bodyHtml = escapeHtml(body).replace(/\n/g, "<br />");
  const closingHtml = escapeHtml(closing).replace(/\n/g, "<br />");
  const instructionsHtml = instructions
    ? `<div style="margin:20px 0;padding:14px 16px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
        <p style="margin:0 0 6px 0;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;color:#475569;">Payment Instructions</p>
        <p style="margin:0;font-size:14px;line-height:1.5;color:#1e293b;white-space:pre-line;">${escapeHtml(instructions)}</p>
      </div>`
    : "";

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
      <p style="margin:0 0 16px 0;font-size:15px;font-weight:600;color:#0f172a;">${escapeHtml(greeting)}</p>
      <p style="margin:0 0 20px 0;font-size:14px;line-height:1.65;color:#334155;">${bodyHtml}</p>
      <div style="margin:20px 0;padding:16px;background-color:#eef2ff;border-radius:8px;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr>
            <td style="padding:4px 0;color:#475569;">Invoice Number</td>
            <td style="padding:4px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(context.invoiceNumber)}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#475569;">Outstanding Amount</td>
            <td style="padding:4px 0;text-align:right;font-weight:600;color:#3730a3;">${escapeHtml(outstandingAmount)}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#475569;">Due Date</td>
            <td style="padding:4px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(context.dueDate)}</td>
          </tr>
        </table>
      </div>
      ${instructionsHtml}
      <p style="margin:20px 0 0 0;font-size:14px;line-height:1.6;color:#334155;">${closingHtml}</p>
      ${
        context.workspaceEmail
          ? `<p style="margin:12px 0 0 0;font-size:12px;color:#64748b;">Questions? Reply to <a href="mailto:${escapeHtml(context.workspaceEmail)}" style="color:#4f46e5;">${escapeHtml(context.workspaceEmail)}</a></p>`
          : ""
      }
    </div>
  </body>
</html>`;

  return {
    subject,
    text: textParts.join("\n"),
    html,
  };
}

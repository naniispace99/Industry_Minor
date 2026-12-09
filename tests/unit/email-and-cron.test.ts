import { describe, expect, it } from "vitest";
import { renderReminderEmail } from "@/lib/email/template";
import { verifyCronAuthorization } from "@/lib/permissions/cron-auth";
import fs from "fs";
import path from "path";

describe("reminder email template rendering", () => {
  it("interpolates invoice placeholders and escapes HTML", () => {
    const rendered = renderReminderEmail(
      {
        subject: "Reminder: {{invoice_number}} ({{outstanding_amount}})",
        greeting: "Hi {{client_name}},",
        body: "Invoice {{invoice_number}} for {{outstanding_amount}} is due {{due_date}}.",
        closing: "Thanks,\n{{workspace_name}}",
      },
      {
        clientName: 'Acme <script>alert("xss")</script>',
        invoiceNumber: "INV-2026-01",
        outstandingMinor: 150050,
        currency: "INR",
        dueDate: "2026-12-25",
        workspaceName: "PixelCraft",
        workspaceEmail: "billing@pixelcraft.in",
        paymentInstructions: "UPI: pixelcraft@icici",
      }
    );

    expect(rendered.subject).toBe("Reminder: INV-2026-01 (₹1,500.50)");
    expect(rendered.text).toContain("UPI: pixelcraft@icici");
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.html).toContain("₹1,500.50");
  });
});

describe("cron endpoint bearer authentication", () => {
  it("rejects missing or mismatched tokens and accepts exact Bearer secret", () => {
    expect(verifyCronAuthorization(null, "super-secret")).toBe(false);
    expect(verifyCronAuthorization("Bearer wrong", "super-secret")).toBe(false);
    expect(verifyCronAuthorization("super-secret", "super-secret")).toBe(false);
    expect(verifyCronAuthorization("Bearer super-secret", undefined)).toBe(false);
    expect(verifyCronAuthorization("Bearer super-secret", "super-secret")).toBe(true);
  });
});

describe("database RLS migration coverage", () => {
  it("enables and forces RLS on all 11 tenant and profile tables", () => {
    const rlsSql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/20261206000002_rls_and_auth_triggers.sql"
      ),
      "utf8"
    );

    const tables = [
      "profiles",
      "workspaces",
      "workspace_members",
      "clients",
      "invoices",
      "payments",
      "payment_promises",
      "reminder_settings",
      "reminder_jobs",
      "communication_events",
      "subscriptions",
    ];

    for (const table of tables) {
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
      expect(rlsSql).toContain(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY`);
    }

    expect(rlsSql).toContain("is_workspace_member");
    expect(rlsSql).toContain("has_workspace_role");
  });
});

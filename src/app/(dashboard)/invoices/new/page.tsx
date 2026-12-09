import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  assertWorkspaceRole,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { InvoiceForm } from "@/components/invoices/invoice-form";
import type { Client } from "@/types/database";

export const metadata = {
  title: "New Invoice",
};

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const { clientId } = await searchParams;
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(ctx.role, ["owner", "admin", "member"], "create invoices");

  const supabase = await createServerSupabaseClient();
  const [{ data: clients }, { count }] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, company_name, archived_at")
      .eq("workspace_id", ctx.workspace.id)
      .order("name", { ascending: true }),
    supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", ctx.workspace.id),
  ]);

  const suggestedNumber = `INV-${1001 + (count ?? 0)}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/invoices"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to invoices
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Create Invoice
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Add an invoice to track its payment status and automate reminders.
        </p>
      </div>

      <InvoiceForm
        clients={(clients ?? []) as Pick<Client, "id" | "name" | "company_name" | "archived_at">[]}
        defaultCurrency={ctx.workspace.currency}
        timezone={ctx.workspace.timezone}
        defaultClientId={clientId}
        suggestedNumber={suggestedNumber}
      />
    </div>
  );
}

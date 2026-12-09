"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  assertWorkspaceRole,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { clientSchema, type ClientInput } from "@/lib/validations/client";
import { mapDatabaseError } from "@/lib/supabase/errors";
import { canAddClient } from "@/services/billing/plan-limits";

export async function createClientAction(
  input: ClientInput
): Promise<{ ok: true; clientId: string } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(ctx.role, ["owner", "admin", "member"], "create clients");

  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid client details",
    };
  }

  const supabase = await createServerSupabaseClient();

  const { count } = await supabase
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", ctx.workspace.id)
    .is("archived_at", null);

  const planCheck = canAddClient({
    plan: ctx.subscription.plan,
    status: ctx.subscription.status,
    currentActiveClients: count ?? 0,
  });
  if (!planCheck.allowed) {
    return { ok: false, error: planCheck.reason! };
  }

  const d = parsed.data;
  const { data, error } = await supabase
    .from("clients")
    .insert({
      workspace_id: ctx.workspace.id,
      name: d.name,
      company_name: d.companyName || null,
      email: d.email,
      phone: d.phone || null,
      country: d.country || null,
      billing_address: d.billingAddress || null,
      notes: d.notes || null,
      reminders_paused: Boolean(d.remindersPaused),
    })
    .select("id")
    .single();

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to create client."),
    };
  }

  revalidatePath("/clients");
  revalidatePath("/dashboard");
  return { ok: true, clientId: data.id };
}

export async function updateClientAction(
  clientId: string,
  input: ClientInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(ctx.role, ["owner", "admin", "member"], "update clients");

  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid client details",
    };
  }

  const supabase = await createServerSupabaseClient();
  const d = parsed.data;

  const { error } = await supabase
    .from("clients")
    .update({
      name: d.name,
      company_name: d.companyName || null,
      email: d.email,
      phone: d.phone || null,
      country: d.country || null,
      billing_address: d.billingAddress || null,
      notes: d.notes || null,
      reminders_paused: Boolean(d.remindersPaused),
    })
    .eq("id", clientId)
    .eq("workspace_id", ctx.workspace.id);

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to update client."),
    };
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${clientId}`);
  return { ok: true };
}

export async function archiveClientAction(
  clientId: string,
  archive: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(
    ctx.role,
    ["owner", "admin", "member"],
    archive ? "archive clients" : "restore clients"
  );

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("clients")
    .update({ archived_at: archive ? new Date().toISOString() : null })
    .eq("id", clientId)
    .eq("workspace_id", ctx.workspace.id);

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to update client archive state."),
    };
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteClientAction(
  clientId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(ctx.role, ["owner", "admin"], "delete clients");

  const supabase = await createServerSupabaseClient();

  const { count } = await supabase
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", ctx.workspace.id)
    .eq("client_id", clientId);

  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error:
        "This client has existing invoices. Archive the client instead so financial history stays intact.",
    };
  }

  const { error } = await supabase
    .from("clients")
    .delete()
    .eq("id", clientId)
    .eq("workspace_id", ctx.workspace.id);

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to delete client."),
    };
  }

  revalidatePath("/clients");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function addClientNoteAction(params: {
  clientId: string;
  invoiceId?: string | null;
  note: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(
    ctx.role,
    ["owner", "admin", "member"],
    "add communication notes"
  );

  const trimmed = params.note.trim();
  if (trimmed.length < 2) {
    return { ok: false, error: "Note cannot be empty." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("communication_events").insert({
    workspace_id: ctx.workspace.id,
    client_id: params.clientId,
    invoice_id: params.invoiceId ?? null,
    event_type: "internal_note",
    description: trimmed,
    metadata: { author_user_id: ctx.userId },
  });

  if (error) {
    return {
      ok: false,
      error: mapDatabaseError(error, "Failed to save note."),
    };
  }

  revalidatePath(`/clients/${params.clientId}`);
  if (params.invoiceId) {
    revalidatePath(`/invoices/${params.invoiceId}`);
  }
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  assertWorkspaceRole,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { onboardingSchema, type OnboardingInput } from "@/lib/validations/auth";
import { mapDatabaseError } from "@/lib/supabase/errors";

export async function completeOnboardingAction(
  input: OnboardingInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();
  assertWorkspaceRole(ctx.role, ["owner", "admin"], "complete onboarding");

  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid onboarding input",
    };
  }

  const data = parsed.data;
  const supabase = await createServerSupabaseClient();

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: data.fullName,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", ctx.userId);

  if (profileError) {
    return {
      ok: false,
      error: mapDatabaseError(profileError, "Failed to update profile details."),
    };
  }

  const { error: workspaceError } = await supabase
    .from("workspaces")
    .update({
      name: data.businessName,
      business_email: data.businessEmail,
      country: data.country,
      currency: data.currency,
      timezone: data.timezone,
      business_type: data.businessType ?? null,
      invoice_tracking_method: data.invoiceTrackingMethod ?? null,
    })
    .eq("id", ctx.workspace.id);

  if (workspaceError) {
    return {
      ok: false,
      error: mapDatabaseError(
        workspaceError,
        "Failed to update workspace settings."
      ),
    };
  }

  const { error: reminderError } = await supabase
    .from("reminder_settings")
    .update({
      enabled: data.remindersEnabled,
      timezone: data.timezone,
    })
    .eq("workspace_id", ctx.workspace.id);

  if (reminderError) {
    return {
      ok: false,
      error: mapDatabaseError(
        reminderError,
        "Failed to save reminder preferences."
      ),
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/settings");
  return { ok: true };
}

export async function skipOnboardingAction(): Promise<void> {
  const ctx = await requireWorkspaceContext();
  const supabase = await createServerSupabaseClient();

  await supabase
    .from("profiles")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", ctx.userId);

  revalidatePath("/dashboard");
  redirect("/dashboard");
}

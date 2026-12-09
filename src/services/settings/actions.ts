"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  canManageWorkspaceSettings,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { CURRENCY_LIST } from "@/lib/calculations/currency";
import { mapDatabaseError } from "@/lib/supabase/errors";

const profileWorkspaceSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  businessName: z.string().trim().min(2, "Business name is required").max(120),
  businessEmail: z.string().trim().email("Enter a valid business email"),
  country: z.string().trim().min(2, "Country is required").max(80),
  currency: z.enum(CURRENCY_LIST as [string, ...string[]]),
  timezone: z.string().trim().min(2, "Timezone is required").max(80),
});

export async function updateProfileAndWorkspaceAction(
  input: z.infer<typeof profileWorkspaceSchema>
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireWorkspaceContext();

  const parsed = profileWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid settings input",
    };
  }

  const d = parsed.data;
  const supabase = await createServerSupabaseClient();

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ full_name: d.fullName })
    .eq("id", ctx.userId);

  if (profileError) {
    return {
      ok: false,
      error: mapDatabaseError(profileError, "Failed to update profile."),
    };
  }

  if (canManageWorkspaceSettings(ctx.role)) {
    const { error: wsError } = await supabase
      .from("workspaces")
      .update({
        name: d.businessName,
        business_email: d.businessEmail,
        country: d.country,
        currency: d.currency,
        timezone: d.timezone,
      })
      .eq("id", ctx.workspace.id);

    if (wsError) {
      return {
        ok: false,
        error: mapDatabaseError(wsError, "Failed to update workspace."),
      };
    }
  }

  revalidatePath("/settings");
  revalidatePath("/settings/profile");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteAccountAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const ctx = await requireWorkspaceContext();

  try {
    const admin = createAdminClient();
    const supabase = await createServerSupabaseClient();

    // If user is the sole owner of the workspace, delete the workspace first
    if (ctx.role === "owner") {
      const { count } = await admin
        .from("workspace_members")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspace.id);

      if ((count ?? 0) <= 1) {
        await admin.from("workspaces").delete().eq("id", ctx.workspace.id);
      }
    }

    const { error } = await admin.auth.admin.deleteUser(ctx.userId);
    if (error) {
      return { ok: false, error: "Unable to delete user account." };
    }

    await supabase.auth.signOut();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Account deletion requires SUPABASE_SERVICE_ROLE_KEY on the server.",
    };
  }
}

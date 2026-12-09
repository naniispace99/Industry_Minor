import { cache } from "react";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  Profile,
  Subscription,
  Workspace,
  WorkspaceContext,
  WorkspaceRole,
} from "@/types/database";

const WRITER_ROLES: WorkspaceRole[] = ["owner", "admin", "member"];
const ADMIN_ROLES: WorkspaceRole[] = ["owner", "admin"];

export function canWriteWorkspace(role: WorkspaceRole): boolean {
  return WRITER_ROLES.includes(role);
}

export function canManageWorkspaceSettings(role: WorkspaceRole): boolean {
  return ADMIN_ROLES.includes(role);
}

export function isWorkspaceOwner(role: WorkspaceRole): boolean {
  return role === "owner";
}

export function assertWorkspaceRole(
  role: WorkspaceRole,
  allowed: WorkspaceRole[],
  actionLabel = "perform this action"
): void {
  if (!allowed.includes(role)) {
    throw new Error(`You do not have permission to ${actionLabel}.`);
  }
}

/**
 * Resolves the authenticated user and their verified workspace membership server-side.
 * Never trusts client-provided user_id or workspace_id.
 */
export const getWorkspaceContext = cache(
  async (): Promise<WorkspaceContext | null> => {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const [{ data: profile }, { data: memberships }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("workspace_members")
        .select("workspace_id, role, workspaces(*)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(1),
    ]);

    const membership = memberships?.[0];
    const workspace = membership?.workspaces as unknown as Workspace | undefined;

    if (!membership || !workspace) {
      return null;
    }

    const { data: subscription } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("workspace_id", workspace.id)
      .maybeSingle();

    const fallbackProfile: Profile = (profile as Profile | null) ?? {
      id: user.id,
      full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
      email: user.email ?? "",
      avatar_url: null,
      onboarding_completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const fallbackSubscription: Subscription = (subscription as Subscription | null) ?? {
      id: "",
      workspace_id: workspace.id,
      plan: "free",
      status: "active",
      billing_provider: null,
      provider_customer_id: null,
      provider_subscription_id: null,
      current_period_end: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    return {
      userId: user.id,
      userEmail: user.email ?? fallbackProfile.email,
      profile: fallbackProfile,
      workspace,
      role: membership.role as WorkspaceRole,
      subscription: fallbackSubscription,
    };
  }
);

export async function requireWorkspaceContext(): Promise<WorkspaceContext> {
  const ctx = await getWorkspaceContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}

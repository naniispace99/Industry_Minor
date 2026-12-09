import { requireWorkspaceContext } from "@/lib/permissions/workspace";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireWorkspaceContext();

  return (
    <AppShell
      workspaceName={ctx.workspace.name}
      userEmail={ctx.userEmail}
      fullName={ctx.profile.full_name}
      role={ctx.role}
      planName={ctx.subscription.plan}
    >
      {children}
    </AppShell>
  );
}

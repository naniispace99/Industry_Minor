import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  canManageWorkspaceSettings,
  requireWorkspaceContext,
} from "@/lib/permissions/workspace";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { AccountSecurityPanel } from "@/components/settings/account-security-panel";

export const metadata = {
  title: "Profile & Account Settings",
};

export default async function ProfileSettingsPage() {
  const ctx = await requireWorkspaceContext();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/settings"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to settings
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Profile &amp; Account
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Update personal and workspace settings or manage account security.
        </p>
      </div>

      <ProfileSettingsForm
        initialFullName={ctx.profile.full_name ?? ""}
        userEmail={ctx.userEmail}
        initialBusinessName={ctx.workspace.name}
        initialBusinessEmail={ctx.workspace.business_email ?? ctx.userEmail}
        initialCountry={ctx.workspace.country}
        initialCurrency={ctx.workspace.currency}
        initialTimezone={ctx.workspace.timezone}
        canManageWorkspace={canManageWorkspaceSettings(ctx.role)}
      />

      <AccountSecurityPanel />
    </div>
  );
}

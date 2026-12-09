import { requireWorkspaceContext } from "@/lib/permissions/workspace";
import { PayPingLogo } from "@/components/layout/logo";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Workspace Setup",
};

export default async function OnboardingPage() {
  const ctx = await requireWorkspaceContext();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="mb-8">
        <PayPingLogo href="/dashboard" />
      </div>
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <OnboardingWizard
          initialFullName={ctx.profile.full_name ?? ""}
          initialBusinessName={ctx.workspace.name}
          initialBusinessEmail={ctx.workspace.business_email ?? ctx.userEmail}
          initialCountry={ctx.workspace.country || "India"}
          initialCurrency={ctx.workspace.currency}
          initialTimezone={ctx.workspace.timezone || "Asia/Kolkata"}
        />
      </div>
    </div>
  );
}

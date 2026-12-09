"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Building2,
  Check,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { CURRENCY_LIST, SUPPORTED_CURRENCIES } from "@/lib/calculations/currency";
import {
  completeOnboardingAction,
  skipOnboardingAction,
} from "@/services/workspaces/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  BusinessType,
  InvoiceTrackingMethod,
  SupportedCurrency,
} from "@/types/database";
import { cn } from "@/lib/utils/cn";

const BUSINESS_TYPES: { value: BusinessType; label: string; desc: string }[] = [
  {
    value: "freelance_development",
    label: "Freelance development",
    desc: "Independent software, web, or mobile developer",
  },
  {
    value: "marketing_agency",
    label: "Marketing / SEO agency",
    desc: "Retainer and campaign-based digital marketing",
  },
  {
    value: "design_agency",
    label: "Design studio",
    desc: "Product, brand, or UI/UX design services",
  },
  {
    value: "consulting",
    label: "Consulting",
    desc: "Advisory, strategy, or fractional services",
  },
  {
    value: "other",
    label: "Other service business",
    desc: "Small B2B service team",
  },
];

const TRACKING_METHODS: {
  value: InvoiceTrackingMethod;
  label: string;
  desc: string;
}[] = [
  {
    value: "spreadsheet",
    label: "Spreadsheets",
    desc: "Google Sheets or Excel trackers",
  },
  {
    value: "accounting_software",
    label: "Accounting software",
    desc: "Zoho Books, Tally, QuickBooks, Xero, or FreshBooks",
  },
  {
    value: "manually",
    label: "Manual email / calendar",
    desc: "Checking sent PDFs and following up manually",
  },
  {
    value: "other",
    label: "Other",
    desc: "Custom workflow or project tool",
  },
];

const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Singapore",
  "Australia/Sydney",
  "UTC",
];

interface OnboardingWizardProps {
  initialFullName: string;
  initialBusinessName: string;
  initialBusinessEmail: string;
  initialCountry: string;
  initialCurrency: SupportedCurrency;
  initialTimezone: string;
}

export function OnboardingWizard({
  initialFullName,
  initialBusinessName,
  initialBusinessEmail,
  initialCountry,
  initialCurrency,
  initialTimezone,
}: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isPending, startTransition] = useTransition();
  const [isSkipping, startSkipTransition] = useTransition();

  const [fullName, setFullName] = useState(initialFullName);
  const [businessName, setBusinessName] = useState(initialBusinessName);
  const [businessEmail, setBusinessEmail] = useState(initialBusinessEmail);
  const [country, setCountry] = useState(initialCountry);
  const [currency, setCurrency] = useState<SupportedCurrency>(initialCurrency);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [businessType, setBusinessType] = useState<BusinessType | undefined>(
    "freelance_development"
  );
  const [trackingMethod, setTrackingMethod] = useState<
    InvoiceTrackingMethod | undefined
  >("accounting_software");
  const [remindersEnabled, setRemindersEnabled] = useState(true);

  function handleNextFromStep1() {
    if (fullName.trim().length < 2) {
      toast.error("Please enter your full name.");
      return;
    }
    if (businessName.trim().length < 2) {
      toast.error("Please enter your business name.");
      return;
    }
    if (!businessEmail.includes("@")) {
      toast.error("Please enter a valid business email.");
      return;
    }
    setStep(2);
  }

  function handleFinish() {
    startTransition(async () => {
      const result = await completeOnboardingAction({
        fullName,
        businessName,
        businessEmail,
        country,
        currency,
        timezone,
        businessType,
        invoiceTrackingMethod: trackingMethod,
        remindersEnabled,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success("Workspace configured! Welcome to PayPing.");
      router.push("/dashboard");
      router.refresh();
    });
  }

  function handleSkip() {
    startSkipTransition(async () => {
      await skipOnboardingAction();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={cn(
                "h-2 w-8 rounded-full transition-colors",
                idx <= step ? "bg-indigo-600" : "bg-slate-200"
              )}
            />
          ))}
          <span className="ml-2 text-xs font-medium text-slate-500">
            Step {step} of 4
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleSkip}
          disabled={isSkipping || isPending}
        >
          {isSkipping ? "Skipping..." : "Skip for now"}
        </Button>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-indigo-600">
              <Building2 className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Workspace Basics
              </span>
            </div>
            <h2 className="text-xl font-semibold text-slate-900">
              Tell us about your business
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              This appears on your polite payment reminder emails.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ob-fullName">Full name</Label>
              <Input
                id="ob-fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Mehta"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ob-businessName">Business name</Label>
              <Input
                id="ob-businessName"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="PixelCraft Studio"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ob-businessEmail">Business email</Label>
            <Input
              id="ob-businessEmail"
              type="email"
              value={businessEmail}
              onChange={(e) => setBusinessEmail(e.target.value)}
              placeholder="billing@pixelcraft.in"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ob-country">Country</Label>
              <Input
                id="ob-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Default currency</Label>
              <Select
                value={currency}
                onValueChange={(val) => setCurrency(val as SupportedCurrency)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_LIST.map((code) => (
                    <SelectItem key={code} value={code}>
                      {SUPPORTED_CURRENCIES[code].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Timezone</Label>
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="button" onClick={handleNextFromStep1}>
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              What type of business do you operate?
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Optional—helps tailor follow-up defaults for your workflow.
            </p>
          </div>

          <div className="grid gap-2.5">
            {BUSINESS_TYPES.map((item) => {
              const selected = businessType === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setBusinessType(item.value)}
                  className={cn(
                    "flex items-center justify-between rounded-lg border p-3.5 text-left transition-colors cursor-pointer",
                    selected
                      ? "border-indigo-600 bg-indigo-50/70"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  )}
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                  {selected && <Check className="h-4 w-4 text-indigo-600" />}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button type="button" onClick={() => setStep(3)}>
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              How do you currently track invoices?
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              PayPing works cleanly alongside your existing invoicing setup.
            </p>
          </div>

          <div className="grid gap-2.5">
            {TRACKING_METHODS.map((item) => {
              const selected = trackingMethod === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setTrackingMethod(item.value)}
                  className={cn(
                    "flex items-center justify-between rounded-lg border p-3.5 text-left transition-colors cursor-pointer",
                    selected
                      ? "border-indigo-600 bg-indigo-50/70"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  )}
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                  {selected && <Check className="h-4 w-4 text-indigo-600" />}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button type="button" onClick={() => setStep(4)}>
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-5">
          <div>
            <div className="mb-2 flex items-center gap-2 text-indigo-600">
              <BellRing className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Automated Follow-ups
              </span>
            </div>
            <h2 className="text-xl font-semibold text-slate-900">
              Enable automated payment reminders?
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Default schedule: 3 days before due date, on due date, and 3, 7,
              and 14 days overdue. You can customize templates anytime.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="pr-4">
              <p className="text-sm font-semibold text-slate-900">
                Polite email reminders
              </p>
              <p className="text-xs text-slate-500">
                Automatically skip paid, cancelled, or archived invoices.
              </p>
            </div>
            <Switch
              checked={remindersEnabled}
              onCheckedChange={setRemindersEnabled}
              aria-label="Enable automated email reminders"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => setStep(3)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button type="button" onClick={handleFinish} disabled={isPending}>
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isPending ? "Saving workspace..." : "Go to dashboard"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

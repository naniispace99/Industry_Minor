"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { CURRENCY_LIST, SUPPORTED_CURRENCIES } from "@/lib/calculations/currency";
import { updateProfileAndWorkspaceAction } from "@/services/settings/actions";
import type { SupportedCurrency } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ProfileSettingsForm({
  initialFullName,
  userEmail,
  initialBusinessName,
  initialBusinessEmail,
  initialCountry,
  initialCurrency,
  initialTimezone,
  canManageWorkspace,
}: {
  initialFullName: string;
  userEmail: string;
  initialBusinessName: string;
  initialBusinessEmail: string;
  initialCountry: string;
  initialCurrency: SupportedCurrency;
  initialTimezone: string;
  canManageWorkspace: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [fullName, setFullName] = useState(initialFullName);
  const [businessName, setBusinessName] = useState(initialBusinessName);
  const [businessEmail, setBusinessEmail] = useState(initialBusinessEmail);
  const [country, setCountry] = useState(initialCountry);
  const [currency, setCurrency] = useState<SupportedCurrency>(initialCurrency);
  const [timezone, setTimezone] = useState(initialTimezone);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateProfileAndWorkspaceAction({
        fullName,
        businessName,
        businessEmail,
        country,
        currency,
        timezone,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success("Profile and workspace saved");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile &amp; Workspace Details</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prof-name">Your full name</Label>
              <Input
                id="prof-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-email">Account email</Label>
              <Input id="prof-email" value={userEmail} disabled />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ws-name">Business / workspace name</Label>
              <Input
                id="ws-name"
                value={businessName}
                disabled={!canManageWorkspace}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-email">Business reply-to email</Label>
              <Input
                id="ws-email"
                type="email"
                value={businessEmail}
                disabled={!canManageWorkspace}
                onChange={(e) => setBusinessEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ws-country">Country</Label>
              <Input
                id="ws-country"
                value={country}
                disabled={!canManageWorkspace}
                onChange={(e) => setCountry(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Default currency</Label>
              <Select
                value={currency}
                disabled={!canManageWorkspace}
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
              <Label htmlFor="ws-tz">Timezone</Label>
              <Input
                id="ws-tz"
                value={timezone}
                disabled={!canManageWorkspace}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save changes
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

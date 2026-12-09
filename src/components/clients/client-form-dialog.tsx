"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { clientSchema, type ClientInput } from "@/lib/validations/client";
import {
  createClientAction,
  updateClientAction,
} from "@/services/clients/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Client } from "@/types/database";

interface ClientFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client | null;
}

export function ClientFormDialog({
  open,
  onOpenChange,
  client,
}: ClientFormDialogProps) {
  const router = useRouter();
  const isEditing = Boolean(client);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ClientInput>({
    resolver: zodResolver(clientSchema) as never,
    defaultValues: {
      name: client?.name ?? "",
      companyName: client?.company_name ?? "",
      email: client?.email ?? "",
      phone: client?.phone ?? "",
      country: client?.country ?? "",
      billingAddress: client?.billing_address ?? "",
      notes: client?.notes ?? "",
      remindersPaused: client?.reminders_paused ?? false,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: client?.name ?? "",
        companyName: client?.company_name ?? "",
        email: client?.email ?? "",
        phone: client?.phone ?? "",
        country: client?.country ?? "",
        billingAddress: client?.billing_address ?? "",
        notes: client?.notes ?? "",
        remindersPaused: client?.reminders_paused ?? false,
      });
    }
  }, [open, client, reset]);

  const remindersPaused = useWatch({ control, name: "remindersPaused" });

  async function onSubmit(values: ClientInput) {
    const result = isEditing && client
      ? await updateClientAction(client.id, values)
      : await createClientAction(values);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(isEditing ? "Client updated" : "Client added");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit client" : "Add client"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update contact details and communication preferences."
              : "Add a client to track invoices and automated payment follow-ups."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="client-name">Contact name *</Label>
              <Input
                id="client-name"
                placeholder="Priya Sharma"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="client-company">Company name</Label>
              <Input
                id="client-company"
                placeholder="Acme SaaS Pvt Ltd"
                {...register("companyName")}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="client-email">Billing email *</Label>
              <Input
                id="client-email"
                type="email"
                placeholder="accounts@acme.com"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="client-phone">Phone</Label>
              <Input
                id="client-phone"
                placeholder="+91 98765 43210"
                {...register("phone")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-country">Country</Label>
            <Input
              id="client-country"
              placeholder="India"
              {...register("country")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-address">Billing address</Label>
            <Textarea
              id="client-address"
              rows={2}
              placeholder="Street, city, postal code"
              {...register("billingAddress")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-notes">Internal notes</Label>
            <Textarea
              id="client-notes"
              rows={2}
              placeholder="Preferred billing cycle, AP contact, or payment quirks"
              {...register("notes")}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Pause automated reminders
              </p>
              <p className="text-xs text-slate-500">
                Skip scheduled emails for this client.
              </p>
            </div>
            <Switch
              checked={Boolean(remindersPaused)}
              onCheckedChange={(checked) => setValue("remindersPaused", checked)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Save changes" : "Add client"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

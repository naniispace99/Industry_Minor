"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { sendManualReminderAction } from "@/services/reminders/actions";
import { Button } from "@/components/ui/button";

export function SendManualReminderButton({
  invoiceId,
  disabled,
}: {
  invoiceId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSend() {
    startTransition(async () => {
      const res = await sendManualReminderAction(invoiceId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Manual payment reminder sent");
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled || isPending}
      onClick={handleSend}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Mail className="h-4 w-4" />
      )}
      {isPending ? "Sending..." : "Send reminder"}
    </Button>
  );
}

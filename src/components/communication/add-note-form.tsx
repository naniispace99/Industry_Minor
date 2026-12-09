"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { addClientNoteAction } from "@/services/clients/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function AddNoteForm({
  clientId,
  invoiceId,
}: {
  clientId: string;
  invoiceId?: string | null;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (note.trim().length < 2) {
      toast.error("Write a brief note before saving.");
      return;
    }

    startTransition(async () => {
      const res = await addClientNoteAction({
        clientId,
        invoiceId,
        note,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      setNote("");
      toast.success("Note added to communication history");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="Log a call summary, client reply, or internal follow-up note..."
      />
      <div className="flex justify-end">
        <Button type="submit" size="sm" variant="outline" disabled={isPending}>
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          Add internal note
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, FilePlus2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { archiveClientAction } from "@/services/clients/actions";
import { Button } from "@/components/ui/button";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import type { Client } from "@/types/database";

export function ClientDetailActions({
  client,
  canWrite,
}: {
  client: Client;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (!canWrite) return null;

  function toggleArchive() {
    startTransition(async () => {
      const res = await archiveClientAction(client.id, !client.archived_at);
      if (!res.ok) {
        toast.error(res.error);
      } else {
        toast.success(
          client.archived_at ? "Client restored" : "Client archived"
        );
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild size="sm">
        <Link href={`/invoices/new?clientId=${client.id}`}>
          <FilePlus2 className="h-4 w-4" />
          New invoice
        </Link>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setEditOpen(true)}
      >
        <Pencil className="h-4 w-4" />
        Edit
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={toggleArchive}
        disabled={isPending}
      >
        {client.archived_at ? (
          <>
            <ArchiveRestore className="h-4 w-4" />
            Restore
          </>
        ) : (
          <>
            <Archive className="h-4 w-4" />
            Archive
          </>
        )}
      </Button>

      <ClientFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        client={client}
      />
    </div>
  );
}

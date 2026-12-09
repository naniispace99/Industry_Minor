import { Badge } from "@/components/ui/badge";
import type { InvoiceStatus, PromiseStatus } from "@/types/database";

const INVOICE_STATUS_MAP: Record<
  InvoiceStatus,
  {
    label: string;
    variant: "default" | "secondary" | "success" | "warning" | "destructive" | "outline";
  }
> = {
  draft: { label: "Draft", variant: "secondary" },
  unpaid: { label: "Unpaid", variant: "default" },
  partially_paid: { label: "Partially Paid", variant: "warning" },
  paid: { label: "Paid", variant: "success" },
  overdue: { label: "Overdue", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
};

const PROMISE_STATUS_MAP: Record<
  PromiseStatus,
  {
    label: string;
    variant: "default" | "secondary" | "success" | "warning" | "destructive" | "outline";
  }
> = {
  pending: { label: "Pending", variant: "warning" },
  fulfilled: { label: "Fulfilled", variant: "success" },
  missed: { label: "Missed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const config = INVOICE_STATUS_MAP[status] ?? INVOICE_STATUS_MAP.unpaid;
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export function PromiseStatusBadge({ status }: { status: PromiseStatus }) {
  const config = PROMISE_STATUS_MAP[status] ?? PROMISE_STATUS_MAP.pending;
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

import Link from "next/link";
import { BellRing } from "lucide-react";

export function PayPingLogo({
  href = "/",
  compact = false,
}: {
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-slate-900"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
        <BellRing className="h-4 w-4" />
      </span>
      {!compact && <span className="text-lg">PayPing</span>}
    </Link>
  );
}

import { formatMinorCurrency } from "@/lib/calculations/currency";
import type { MonthlyChartBucket } from "@/services/dashboard/dashboard-service";
import type { SupportedCurrency } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function MonthlyReceivablesChart({
  buckets,
  currency,
}: {
  buckets: MonthlyChartBucket[];
  currency: SupportedCurrency;
}) {
  const maxVal = Math.max(
    1,
    ...buckets.flatMap((b) => [b.invoicedMinor, b.collectedMinor])
  );
  const hasAnyData = buckets.some(
    (b) => b.invoicedMinor > 0 || b.collectedMinor > 0
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle>Monthly Receivables ({currency})</CardTitle>
          <p className="mt-1 text-xs text-slate-500">
            Invoiced vs collected over the last 6 months
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
            Invoiced
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
            Collected
          </span>
        </div>
      </CardHeader>
      <CardContent>
        {!hasAnyData ? (
          <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-sm text-slate-500">
            Invoiced and collected totals in {currency} will appear here as you
            create invoices and record payments.
          </div>
        ) : (
          <div className="grid h-48 grid-cols-6 items-end gap-3 pt-4">
            {buckets.map((bucket) => {
              const invPct = Math.round((bucket.invoicedMinor / maxVal) * 100);
              const colPct = Math.round((bucket.collectedMinor / maxVal) * 100);

              return (
                <div
                  key={bucket.monthKey}
                  className="flex h-full flex-col items-center justify-end gap-2"
                >
                  <div className="flex h-36 w-full items-end justify-center gap-1.5">
                    <div
                      title={`Invoiced: ${formatMinorCurrency(
                        bucket.invoicedMinor,
                        currency
                      )}`}
                      className="w-4 rounded-t-sm bg-indigo-500 transition-all sm:w-5"
                      style={{
                        height: `${bucket.invoicedMinor > 0 ? Math.max(6, invPct) : 2}%`,
                        opacity: bucket.invoicedMinor > 0 ? 1 : 0.15,
                      }}
                    />
                    <div
                      title={`Collected: ${formatMinorCurrency(
                        bucket.collectedMinor,
                        currency
                      )}`}
                      className="w-4 rounded-t-sm bg-emerald-500 transition-all sm:w-5"
                      style={{
                        height: `${bucket.collectedMinor > 0 ? Math.max(6, colPct) : 2}%`,
                        opacity: bucket.collectedMinor > 0 ? 1 : 0.15,
                      }}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

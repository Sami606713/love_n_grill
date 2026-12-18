"use client";

import { useState } from "react";
import { CHART } from "@/components/charts/colors";
import { formatPKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/** `note` is the hover detail line, prepared on the server. */
type Row = { key: string; label: string; revenue: number; orders: number; qty?: number; note?: string };

/**
 * Ranked horizontal bars (one hue, largest first): name · bar · value at the tip.
 * Hover/focus shows the detail line; the figures are also printed, so nothing is hover-only.
 */
export function RankedBars({ rows, metric = "revenue", empty = "No sales yet" }: { rows: Row[]; metric?: "revenue" | "qty"; empty?: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const val = (r: Row) => (metric === "qty" ? (r.qty ?? 0) : r.revenue);
  const max = Math.max(...rows.map(val), 0);
  const total = rows.reduce((s, r) => s + val(r), 0);

  if (total === 0) return <p className="py-8 text-center text-sm text-muted">{empty}</p>;

  return (
    <ul className="space-y-3" onMouseLeave={() => setHover(null)}>
      {rows.map((r) => {
        const v = val(r);
        const share = total ? Math.round((v / total) * 100) : 0;
        return (
          <li key={r.key} tabIndex={0} onMouseEnter={() => setHover(r.key)} onFocus={() => setHover(r.key)} onBlur={() => setHover(null)} className="group outline-none">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate">{r.label}</span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold">{metric === "qty" ? `${v} sold` : formatPKR(v)}</span>
                <span className="ml-2 text-xs text-muted">{share}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-fg/5">
              <div
                className={cn("h-full rounded-full transition-opacity", hover && hover !== r.key && "opacity-40")}
                style={{ width: `${max ? Math.max((v / max) * 100, v > 0 ? 1.5 : 0) : 0}%`, background: CHART.magnitude }}
              />
            </div>
            {hover === r.key && <p className="mt-1 text-xs text-muted">{r.note ?? `${r.orders} order${r.orders === 1 ? "" : "s"}${r.qty != null ? ` · ${r.qty} items` : ""}`}</p>}
          </li>
        );
      })}
    </ul>
  );
}

"use client";

import { useState } from "react";
import { CHART } from "@/components/charts/colors";
import { compactPKR, niceMax } from "@/components/charts/format";
import { formatPKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

type Point = { key: string; label: string; revenue: number; orders: number };

/**
 * Revenue over time: one series, columns ≤24px with a 4px rounded cap,
 * hairline grid, hover/focus tooltip, and a table view for accessibility.
 */
export function ColumnChart({ points, height = 220, caption }: { points: Point[]; height?: number; caption: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = niceMax(Math.max(...points.map((p) => p.revenue), 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  // Show at most ~8 x-labels so they never collide.
  const every = Math.max(1, Math.ceil(points.length / 8));
  const total = points.reduce((s, p) => s + p.revenue, 0);
  const active = hover != null ? points[hover] : null;

  return (
    <figure>
      <div className="mb-3 flex items-center justify-between gap-3">
        <figcaption className="text-sm text-muted">{caption}</figcaption>
        <button onClick={() => setAsTable((t) => !t)} className="rounded-md border border-line px-2.5 py-1 text-xs font-medium text-muted hover:text-fg">
          {asTable ? "Chart" : "Table"}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-72 overflow-auto rounded-btn border border-line">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-raised text-left text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Period</th>
                <th className="px-3 py-2 text-right font-medium">Orders</th>
                <th className="px-3 py-2 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {points.map((p) => (
                <tr key={p.key}>
                  <td className="px-3 py-1.5">{p.label}</td>
                  <td className="px-3 py-1.5 text-right">{p.orders}</td>
                  <td className="px-3 py-1.5 text-right">{formatPKR(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : total === 0 ? (
        <div className="grid place-items-center rounded-btn border border-dashed border-line text-sm text-muted" style={{ height }}>
          No sales in this period yet
        </div>
      ) : (
        <div className="relative flex gap-3" onMouseLeave={() => setHover(null)}>
          {/* y-axis */}
          <div className="relative w-10 shrink-0 text-right text-[11px] text-muted tabular-nums" style={{ height }}>
            {ticks.map((t) => (
              <span key={t} className="absolute right-0" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
                {compactPKR(t)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative" style={{ height }}>
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 h-px" style={{ bottom: `${(t / max) * 100}%`, background: CHART.grid }} />
              ))}
              <div className="absolute inset-0 flex items-end">
                {points.map((p, i) => (
                  <button
                    key={p.key}
                    type="button"
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    aria-label={`${p.label}: ${formatPKR(p.revenue)}, ${p.orders} orders`}
                    className="group flex h-full min-w-0 flex-1 items-end justify-center px-[1px] focus:outline-none"
                  >
                    <span
                      className={cn("block w-full max-w-6 rounded-t-[4px] transition-opacity", hover != null && hover !== i && "opacity-40")}
                      style={{ height: `${(p.revenue / max) * 100}%`, minHeight: p.revenue > 0 ? 2 : 0, background: CHART.magnitude }}
                    />
                  </button>
                ))}
              </div>
              {active && hover != null && (
                <div
                  className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-btn border border-line bg-raised px-3 py-2 text-xs shadow-pop"
                  style={{ left: `${((hover + 0.5) / points.length) * 100}%`, bottom: `calc(${Math.min((active.revenue / max) * 100, 80)}% + 10px)` }}
                >
                  <p className="font-semibold">{active.label}</p>
                  <p className="mt-0.5 tabular-nums">{formatPKR(active.revenue)}</p>
                  <p className="text-muted">{active.orders} order{active.orders === 1 ? "" : "s"}</p>
                </div>
              )}
            </div>
            <div className="mt-2 flex text-[11px] text-muted">
              {points.map((p, i) => (
                <span key={p.key} className="min-w-0 flex-1 truncate text-center">
                  {i % every === 0 ? p.label : ""}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}

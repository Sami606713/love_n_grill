"use client";

import { useState } from "react";
import { CHART } from "@/components/charts/colors";
import { compactPKR, niceMax } from "@/components/charts/format";
import { formatPKR } from "@/lib/pricing";

type Point = { key: string; label: string; revenue: number; orders: number };

/**
 * Revenue trend: one 2px line with a faint area, hairline grid, a crosshair +
 * tooltip on hover/focus, the latest value labelled at the end, and a table view.
 */
export function LineChart({ points, height = 220, caption }: { points: Point[]; height?: number; caption: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = niceMax(Math.max(...points.map((p) => p.revenue), 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const every = Math.max(1, Math.ceil(points.length / 7));
  const total = points.reduce((s, p) => s + p.revenue, 0);

  // Plot in a 0–100 box; the SVG stretches to the container.
  const x = (i: number) => (points.length === 1 ? 50 : (i / (points.length - 1)) * 100);
  const y = (v: number) => 100 - (v / max) * 100;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.revenue)}`).join(" ");
  const area = `${line} L100,100 L0,100 Z`;
  const last = points[points.length - 1];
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
                <th className="px-3 py-2 font-medium">Day</th>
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
        <div className="flex gap-3" onMouseLeave={() => setHover(null)}>
          <div className="relative w-10 shrink-0 text-right text-[11px] text-muted tabular-nums" style={{ height }}>
            {ticks.map((t) => (
              <span key={t} className="absolute right-0" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
                {compactPKR(t)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1 pr-12">
            <div className="relative" style={{ height }}>
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 h-px" style={{ bottom: `${(t / max) * 100}%`, background: CHART.grid }} />
              ))}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
                <path d={area} fill={CHART.magnitude} opacity={0.07} />
                <path d={line} fill="none" stroke={CHART.magnitude} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>

              {/* Latest value, labelled at the end of the line */}
              <span className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-surface" style={{ left: "100%", bottom: `${100 - y(last.revenue)}%`, background: CHART.magnitude }} />
              <span className="absolute ml-2 translate-y-1/2 whitespace-nowrap text-xs font-semibold tabular-nums" style={{ left: "100%", bottom: `${100 - y(last.revenue)}%` }}>
                {compactPKR(last.revenue)}
              </span>

              {/* Crosshair + tooltip */}
              {active && hover != null && (
                <>
                  <div className="absolute inset-y-0 w-px bg-fg/25" style={{ left: `${x(hover)}%` }} />
                  <span className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-surface" style={{ left: `${x(hover)}%`, bottom: `${100 - y(active.revenue)}%`, background: CHART.magnitude }} />
                  <div
                    className="pointer-events-none absolute top-0 z-10 rounded-btn border border-line bg-raised px-3 py-2 text-xs shadow-pop"
                    style={x(hover) > 60 ? { right: `calc(${100 - x(hover)}% + 10px)` } : { left: `calc(${x(hover)}% + 10px)` }}
                  >
                    <p className="font-semibold">{active.label}</p>
                    <p className="mt-0.5 tabular-nums">{formatPKR(active.revenue)}</p>
                    <p className="text-muted">{active.orders} order{active.orders === 1 ? "" : "s"}</p>
                  </div>
                </>
              )}

              {/* Hit areas: wider than the line, one per day */}
              <div className="absolute inset-0">
                {points.map((p, i) => (
                  <button
                    key={p.key}
                    type="button"
                    style={{ left: `${x(i)}%`, width: `${100 / Math.max(points.length - 1, 1)}%` }}
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    aria-label={`${p.label}: ${formatPKR(p.revenue)}, ${p.orders} orders`}
                    className="absolute inset-y-0 -translate-x-1/2 focus:outline-none"
                  />
                ))}
              </div>
            </div>
            <div className="relative mt-2 h-4 text-[11px] text-muted">
              {points.map((p, i) => {
                const lastOne = i === points.length - 1;
                // Every few days, plus the last day; skip one that would crowd the last label.
                const show = lastOne || (i % every === 0 && points.length - 1 - i >= every / 2);
                return show ? (
                  <span key={p.key} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${x(i)}%` }}>
                    {p.label}
                  </span>
                ) : null;
              })}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}

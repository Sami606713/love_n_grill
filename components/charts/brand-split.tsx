import { CHART } from "@/components/charts/colors";
import { formatPKR } from "@/lib/pricing";

type Part = { key: string; label: string; revenue: number; qty?: number };

/**
 * Grill vs Brew: thin segmented bar (2px surface gap between parts) with the
 * figures beside it, so the list carries names and amounts and the bar the shape.
 */
export function BrandSplit({ parts }: { parts: Part[] }) {
  const total = parts.reduce((s, p) => s + p.revenue, 0);
  const color = (k: string) => (k === "brew" ? CHART.brew : CHART.grill);

  if (total === 0) return <p className="py-8 text-center text-sm text-muted">No sales yet</p>;

  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label} ${Math.round((p.revenue / total) * 100)}%`).join(", ")}>
        {parts
          .filter((p) => p.revenue > 0)
          .map((p) => (
            <span key={p.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(p.revenue / total) * 100}%`, background: color(p.key) }} />
          ))}
      </div>
      <ul className="mt-5 space-y-3">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-3 text-sm">
            <span className="size-3 shrink-0 rounded-[3px]" style={{ background: color(p.key) }} aria-hidden />
            <span className="flex-1">{p.label}</span>
            <span className="tabular-nums font-semibold">{formatPKR(p.revenue)}</span>
            <span className="w-10 text-right text-xs text-muted tabular-nums">{Math.round((p.revenue / total) * 100)}%</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">Item revenue before delivery fees and tax.</p>
    </div>
  );
}

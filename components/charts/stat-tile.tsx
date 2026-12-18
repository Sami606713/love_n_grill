import { cn } from "@/lib/utils";

/** KPI tile: label · value · delta vs a named period. */
export function StatTile({
  label,
  value,
  delta,
  goodWhen = "up",
  hint,
}: {
  label: string;
  value: string;
  /** Change vs the comparison period, as a fraction (0.12 = +12%). null = no comparison data. */
  delta?: { change: number | null; vs: string };
  goodWhen?: "up" | "down";
  hint?: string;
}) {
  const c = delta?.change;
  const up = c != null && c > 0.0005;
  const down = c != null && c < -0.0005;
  const good = (up && goodWhen === "up") || (down && goodWhen === "down");
  const bad = (down && goodWhen === "up") || (up && goodWhen === "down");
  return (
    <div className="rounded-card border border-line bg-surface p-5 shadow-card">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        {delta &&
          (c == null ? (
            <span className="text-muted">No data for {delta.vs}</span>
          ) : (
            <>
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold", good && "bg-ok/12 text-ok", bad && "bg-danger/12 text-danger", !good && !bad && "bg-fg/8 text-muted")}>
                <span aria-hidden>{up ? "▲" : down ? "▼" : "•"}</span>
                {up || down ? `${Math.abs(Math.round(c * 100))}%` : "no change"}
              </span>
              <span className="text-muted">vs {delta.vs}</span>
            </>
          ))}
        {hint && <span className="text-muted">{hint}</span>}
      </div>
    </div>
  );
}

export const pctChange = (now: number, before: number) => (before === 0 ? (now === 0 ? 0 : null) : (now - before) / before);

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "month", label: "This month" },
];

/** One row of date controls above the charts: presets + a custom range. */
export function RangePicker({ current, from, to, basePath = "/admin/reports" }: { current: string; from: string; to: string; basePath?: string }) {
  const router = useRouter();
  const [custom, setCustom] = useState(current === "custom");
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap rounded-btn border border-line bg-surface p-1">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            onClick={() => {
              setCustom(false);
              router.push(`${basePath}?range=${p.key}`);
            }}
            className={cn("h-8 rounded-md px-3 text-sm", current === p.key && !custom ? "bg-fg text-bg font-semibold" : "text-muted hover:text-fg")}
          >
            {p.label}
          </button>
        ))}
        <button onClick={() => setCustom(true)} className={cn("h-8 rounded-md px-3 text-sm", custom ? "bg-fg text-bg font-semibold" : "text-muted hover:text-fg")}>
          Custom
        </button>
      </div>
      {custom && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (f && t) router.push(`${basePath}?range=custom&from=${f}&to=${t}`);
          }}
        >
          <input type="date" value={f} max={t || undefined} onChange={(e) => setF(e.target.value)} className="h-9 rounded-btn border border-line bg-surface px-2 text-sm text-fg [color-scheme:dark]" aria-label="From" />
          <span className="text-muted">→</span>
          <input type="date" value={t} min={f || undefined} onChange={(e) => setT(e.target.value)} className="h-9 rounded-btn border border-line bg-surface px-2 text-sm text-fg [color-scheme:dark]" aria-label="To" />
          <button className="h-9 rounded-btn bg-accent px-3 text-sm font-semibold text-on-accent">Apply</button>
        </form>
      )}
    </div>
  );
}

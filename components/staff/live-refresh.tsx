"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { useLive } from "@/lib/use-live";

/** Re-renders the page (server data) whenever orders, tables or requests change. */
export function LiveRefresh() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connected = useLive("/api/live/kitchen", () => {
    // Collapse bursts of changes into one refresh.
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.refresh(), 800);
  });
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-muted">
      <span className={connected ? "size-2 rounded-full bg-ok" : "size-2 animate-pulse rounded-full bg-danger"} />
      {connected ? "Live" : "Reconnecting…"}
    </span>
  );
}

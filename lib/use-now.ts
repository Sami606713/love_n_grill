"use client";

import { useEffect, useState } from "react";

/** Current time, refreshed every 30 s. Null until the page runs in the browser. */
export function useNow(everyMs = 30_000) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

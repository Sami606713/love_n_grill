"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Subscribe to a Server-Sent Events endpoint and call `onChange` whenever the
 * server says something changed. EventSource reconnects on its own after
 * drops (e.g. load-shedding); we refetch on every reconnect to catch up.
 */
export function useLive(url: string | null, onChange: (topic: string) => void) {
  const cb = useRef(onChange);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    cb.current = onChange;
  });

  useEffect(() => {
    if (!url) return;
    const es = new EventSource(url);
    let first = true;
    es.addEventListener("ready", () => {
      setConnected(true);
      if (!first) cb.current("*"); // reconnected: catch up on anything missed
      first = false;
    });
    es.addEventListener("change", (e) => {
      try {
        cb.current((JSON.parse((e as MessageEvent).data) as { topic: string }).topic);
      } catch {
        cb.current("*");
      }
    });
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, [url]);

  return connected;
}

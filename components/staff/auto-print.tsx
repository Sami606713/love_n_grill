"use client";

import { useEffect } from "react";

/** Prints the page once it has loaded (used inside the counter's hidden print frame). */
export function AutoPrint() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 300);
    return () => clearTimeout(t);
  }, []);
  return null;
}

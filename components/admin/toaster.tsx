"use client";

import { Toaster as Sonner } from "sonner";

/** Toast messages ("Saved", "Hidden from menu"…) for staff screens. */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      toastOptions={{ style: { background: "var(--b-raised)", border: "1px solid var(--b-line)", color: "var(--b-fg)" } }}
    />
  );
}

"use client";

import { Toaster as Sonner } from "sonner";

/** Toast messages ("Saved", "Hidden from menu"…) for staff screens. */
export function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="bottom-right"
      richColors
      closeButton
      toastOptions={{ style: { background: "#1c1815", border: "1px solid #2a2420", color: "#f4eee7" } }}
    />
  );
}

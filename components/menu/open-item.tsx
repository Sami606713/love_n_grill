"use client";

import type { MenuItem } from "@/lib/types";
import { useUI } from "@/lib/ui-store";

/** Any element that opens the item sheet, so server components can design their own cards. */
export function OpenItem({ item, className, children, label }: { item: MenuItem; className?: string; children: React.ReactNode; label?: string }) {
  const openItem = useUI((s) => s.openItem);
  return (
    <button type="button" onClick={() => openItem(item)} className={className} aria-label={label}>
      {children}
    </button>
  );
}

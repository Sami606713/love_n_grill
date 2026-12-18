"use client";

import { FoodImage } from "@/components/menu/food-image";
import { formatPKR, startingPrice } from "@/lib/pricing";
import type { MenuItem } from "@/lib/types";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

/** Grill deals look like kitchen tickets: notched edges and a dashed tear line. */
export function DealCard({ item, featured }: { item: MenuItem; featured?: boolean }) {
  const openItem = useUI((s) => s.openItem);
  const parts = item.description.split("+").map((p) => p.trim()).filter(Boolean);

  return (
    <button
      onClick={() => openItem(item)}
      className={cn(
        "ticket group relative flex flex-col text-left transition-transform duration-300 hover:-translate-y-1.5 hover:rotate-[-0.6deg]",
        featured ? "bg-accent text-on-accent" : "bg-surface",
      )}
    >
      <div className="relative flex-1 overflow-hidden p-7 pb-6">
        {item.image && (
          <div className="absolute -right-10 -top-6 size-48 overflow-hidden rounded-full opacity-90 transition-transform duration-500 group-hover:scale-110">
            <FoodImage src={item.image} alt="" sizes="200px" />
          </div>
        )}
        <p className={cn("relative text-[11px] font-bold uppercase tracking-[0.25em]", featured ? "text-on-accent/70" : "text-accent")}>
          {item.tag || "Deal"}
        </p>
        <h3 className="relative mt-2 max-w-[60%] text-5xl">{item.name}</h3>
        <ul className={cn("relative mt-5 space-y-1.5 text-sm", featured ? "text-on-accent/85" : "text-muted")}>
          {parts.map((p) => (
            <li key={p} className="flex gap-2">
              <span aria-hidden>—</span>
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className={cn("mx-6 border-t-2 border-dashed", featured ? "border-on-accent/30" : "border-line")} />
      <div className="flex items-center justify-between px-7 py-5">
        <span className="font-display text-4xl">{formatPKR(startingPrice(item))}</span>
        <span className={cn("text-xs font-bold uppercase tracking-widest", featured ? "text-on-accent" : "text-accent")}>Grab it →</span>
      </div>
    </button>
  );
}

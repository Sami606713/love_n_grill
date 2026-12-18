"use client";

import { useBrand } from "@/components/brand-context";
import { FoodImage } from "@/components/menu/food-image";
import { FlameIcon, PlusIcon } from "@/components/ui/icons";
import { formatPKR, startingPrice } from "@/lib/pricing";
import type { MenuItem } from "@/lib/types";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

export function MenuCard({ item, icon, priority, index }: { item: MenuItem; icon?: string | null; priority?: boolean; index?: number }) {
  const brand = useBrand();
  const openItem = useUI((s) => s.openItem);
  const from = item.variants.length > 1;
  const sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw";

  if (brand.id === "brew") {
    return (
      <button onClick={() => openItem(item)} className={cn("group flex w-full flex-col text-left", !item.isAvailable && "opacity-60")}>
        <div className="arch relative aspect-[4/5] overflow-hidden bg-fg shadow-card transition-transform duration-500 group-hover:-translate-y-1.5">
          <FoodImage src={item.image} alt={item.name} fallbackIcon={icon} priority={priority} sizes={sizes} className="transition-transform duration-700 group-hover:scale-105" />
          {item.isPopular && (
            <span className="absolute left-1/2 top-5 -translate-x-1/2 rounded-full bg-bg/90 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-accent-2 backdrop-blur">
              Loved
            </span>
          )}
          {!item.isAvailable && <span className="absolute inset-x-4 bottom-4 rounded-full bg-danger py-1.5 text-center text-xs font-bold text-white">Sold out today</span>}
        </div>
        <div className="mt-4 flex items-start justify-between gap-3 px-1">
          <div>
            {item.tag && <p className="text-xs font-semibold uppercase tracking-widest text-muted">{item.tag}</p>}
            <h3 className="mt-1 text-2xl leading-tight">{item.name}</h3>
          </div>
          <span className="mt-1 grid size-10 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-transform group-hover:rotate-90">
            <PlusIcon width={18} height={18} />
          </span>
        </div>
        <p className="mt-1 px-1 font-semibold text-accent-2">
          {from && <span className="mr-1 text-sm font-normal text-muted">from</span>}
          {formatPKR(startingPrice(item))}
        </p>
      </button>
    );
  }

  return (
    <button
      onClick={() => openItem(item)}
      className={cn(
        "group relative flex w-full flex-col overflow-hidden rounded-card border border-line bg-surface text-left transition-all duration-300",
        "hover:-translate-y-1 hover:border-accent/60 hover:shadow-card",
        !item.isAvailable && "opacity-60",
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-bg">
        <FoodImage src={item.image} alt={item.name} fallbackIcon={icon} priority={priority} sizes={sizes} className="transition-transform duration-700 group-hover:scale-110" />
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent" />
        {index != null && (
          <span className="absolute right-4 top-3 font-display text-5xl text-fg/90 [text-shadow:0_2px_20px_rgba(0,0,0,.7)]">
            {String(index + 1).padStart(2, "0")}
          </span>
        )}
        <div className="absolute left-3 top-3 flex gap-1.5">
          {item.isPopular && <span className="rounded-md bg-accent px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-on-accent">Hot pick</span>}
          {item.isSpicy && (
            <span className="grid size-7 place-items-center rounded-md bg-bg/80 text-accent backdrop-blur" aria-label="Spicy" title="Spicy">
              <FlameIcon width={15} height={15} />
            </span>
          )}
        </div>
        {!item.isAvailable && <span className="absolute inset-x-0 bottom-0 bg-danger py-1.5 text-center text-xs font-bold uppercase tracking-widest">Sold out today</span>}
      </div>
      <div className="flex flex-1 flex-col p-5 pt-3">
        <h3 className="text-[1.7rem]">{item.name}</h3>
        {item.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{item.description}</p>}
        <div className="mt-auto flex items-end justify-between pt-5">
          <p>
            {from && <span className="mr-1.5 text-[10px] font-bold uppercase tracking-widest text-muted">from</span>}
            <span className="font-display text-2xl text-accent-2">{formatPKR(startingPrice(item))}</span>
          </p>
          <span className="grid size-10 place-items-center rounded-md border border-line transition-all group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent">
            <PlusIcon width={18} height={18} />
          </span>
        </div>
      </div>
    </button>
  );
}

"use client";

import { useMemo, useState } from "react";
import { MenuCard } from "@/components/menu/menu-card";
import { SearchIcon } from "@/components/ui/icons";
import { belongsTo, type BrandId } from "@/lib/brand";
import type { MenuCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TableMenu({ menu, brand, setBrand }: { menu: MenuCategory[]; brand: BrandId; setBrand: (b: BrandId) => void }) {
  const [query, setQuery] = useState("");
  const cats = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menu
      .filter((c) => belongsTo(brand, c.slug))
      .map((c) => ({ ...c, items: q ? c.items.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(q)) : c.items }))
      .filter((c) => c.items.length);
  }, [menu, brand, query]);

  return (
    <div>
      <div className="sticky top-[61px] z-20 space-y-3 border-b border-line/70 bg-bg/90 px-4 py-3 backdrop-blur-xl">
        <div className="grid grid-cols-2 rounded-full border border-line bg-surface p-1 text-sm font-bold">
          {(["grill", "brew"] as const).map((b) => (
            <button key={b} onClick={() => setBrand(b)} className={cn("h-10 rounded-full transition-colors", brand === b ? "bg-accent text-on-accent" : "text-muted")}>
              {b === "grill" ? "🔥 Food" : "☕ Drinks & sweets"}
            </button>
          ))}
        </div>
        <label className="relative block">
          <span className="sr-only">Search</span>
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" width={16} height={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the menu" className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm focus:border-accent focus:outline-none" />
        </label>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {cats.map((c) => (
            <a key={c.slug} href={`#t-${c.slug}`} className="shrink-0 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold text-fg/80">
              {c.icon} {c.name}
            </a>
          ))}
        </div>
      </div>

      <div className="px-4">
        {cats.length === 0 && <p className="py-16 text-center text-muted">Nothing matches &ldquo;{query}&rdquo;.</p>}
        {cats.map((c) => (
          <section key={c.slug} id={`t-${c.slug}`} className="scroll-mt-48 pt-8">
            <h2 className="text-4xl">{c.name}</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {c.items.map((i) => (
                <MenuCard key={i.id} item={i} icon={c.icon} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

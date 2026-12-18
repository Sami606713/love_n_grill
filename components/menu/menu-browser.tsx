"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useBrand } from "@/components/brand-context";
import { FlameIcon, SearchIcon } from "@/components/ui/icons";
import { MenuCard } from "@/components/menu/menu-card";
import type { MenuCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "all" | "popular" | "spicy";

export function MenuBrowser({ categories }: { categories: MenuCategory[] }) {
  const brand = useBrand();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [active, setActive] = useState(categories[0]?.slug);
  const chipBar = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .map((c) => ({
        ...c,
        items: c.items.filter((i) => {
          if (filter === "popular" && !i.isPopular) return false;
          if (filter === "spicy" && !i.isSpicy) return false;
          if (!q) return true;
          return `${i.name} ${i.description} ${i.tag ?? ""} ${c.name}`.toLowerCase().includes(q);
        }),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, query, filter]);

  // Highlight the category currently on screen.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-140px 0px -60% 0px" },
    );
    visible.forEach((c) => {
      const el = document.getElementById(c.slug);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [visible]);

  // Keep the active chip scrolled into view in the chip bar.
  useEffect(() => {
    const chip = chipBar.current?.querySelector<HTMLElement>(`[data-slug="${active}"]`);
    chip?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);

  return (
    <div>
      <div className="sticky top-18 z-30 -mx-5 border-b border-line/60 bg-bg/90 px-5 pb-3 pt-3 backdrop-blur-xl md:-mx-10 md:px-10">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative flex-1 md:max-w-sm">
            <span className="sr-only">Search the menu</span>
            <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" width={18} height={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={brand.id === "grill" ? "Search pizzas, zinger, broast…" : "Search latte, bubble tea, mango…"}
              className="h-12 w-full rounded-full border border-line bg-surface pl-11 pr-4 placeholder:text-muted/70 focus:border-accent focus:outline-none"
            />
          </label>
          <div className="flex gap-2">
            {(brand.id === "grill" ? (["all", "popular", "spicy"] as const) : (["all", "popular"] as const)).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold capitalize transition-colors",
                  filter === f ? "border-accent bg-accent text-on-accent" : "border-line text-fg/80 hover:border-fg/30",
                )}
              >
                {f === "spicy" && <FlameIcon width={15} height={15} />}
                {f === "all" ? "Everything" : f}
              </button>
            ))}
          </div>
        </div>
        <div ref={chipBar} className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 md:-mx-10 md:px-10">
          {visible.map((c) => (
            <a
              key={c.slug}
              href={`#${c.slug}`}
              data-slug={c.slug}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                active === c.slug ? "bg-fg text-on-accent" : "bg-surface text-fg/75 hover:text-fg",
              )}
            >
              <span className="mr-1.5" aria-hidden>{c.icon}</span>
              {c.name}
            </a>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="py-24 text-center">
          <p className="font-display text-3xl">Nothing on the grill for &ldquo;{query}&rdquo;</p>
          <p className="mt-2 text-muted">Try another word, or clear the filters.</p>
          <button onClick={() => { setQuery(""); setFilter("all"); }} className="mt-6 text-accent underline underline-offset-4">
            Clear search
          </button>
        </div>
      ) : (
        visible.map((c, ci) => (
          <section key={c.slug} id={c.slug} className="pt-12" aria-labelledby={`${c.slug}-title`}>
            <div className="flex items-baseline justify-between gap-4 border-b border-line/60 pb-4">
              <h2 id={`${c.slug}-title`} className="text-4xl md:text-5xl">
                {c.name}
              </h2>
              <span className="text-sm text-muted">{c.items.length} items</span>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {c.items.map((item, ii) => (
                <MenuCard key={item.id} item={item} icon={c.icon} priority={ci === 0 && ii < 4} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

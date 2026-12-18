"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useBrand } from "@/components/brand-context";
import { BrandSwitch } from "@/components/site/brand-switch";
import { buttonStyles } from "@/components/ui/button";
import { BagIcon, CloseIcon, MenuIcon } from "@/components/ui/icons";
import { href, type BrandId } from "@/lib/brand";
import { cartCount, useCart } from "@/lib/cart-store";
import { useHydrated } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

const navFor = (id: BrandId) => [
  { href: href(id, "/menu"), label: "Menu" },
  id === "grill" ? { href: href(id, "/menu#deals"), label: "Deals" } : { href: href(id, "/menu#ice-cream"), label: "Scoops" },
  { href: href(id, "/story"), label: "Story" },
  { href: href(id, "/contact"), label: "Visit" },
];

export function Wordmark({ className }: { className?: string }) {
  const brand = useBrand();
  if (brand.id === "brew") {
    return (
      <Link href={href("brew", "/")} aria-label="Love n' Brew home" className={cn("font-display text-[1.65rem] font-medium leading-none tracking-tight", className)}>
        love <em className="text-accent-2">n&apos;</em> brew
      </Link>
    );
  }
  return (
    <Link href="/" aria-label="Love n' Grill home" className={cn("font-display text-[1.7rem] uppercase leading-none", className)}>
      Love<span className="mx-1 text-accent">n&apos;</span>Grill
    </Link>
  );
}

export function SiteHeader() {
  const brand = useBrand();
  const nav = navFor(brand.id);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hydrated = useHydrated();
  const count = useCart((s) => cartCount(s.lines));
  const openCart = useCart((s) => s.open);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-all duration-300",
        scrolled || mobileOpen ? "border-b border-line/70 bg-bg/85 backdrop-blur-xl" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-18 max-w-[90rem] items-center gap-4 px-5 md:px-10">
        <Wordmark />

        <BrandSwitch className="ml-auto hidden md:ml-6 sm:grid" />

        <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Main">
          <Suspense fallback={<NavLinks items={nav} pathname={null} />}>
            <ActiveNavLinks items={nav} />
          </Suspense>
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-4">
          <button
            onClick={openCart}
            className="relative grid size-11 place-items-center rounded-full border border-line bg-surface transition-colors hover:border-accent"
            aria-label={`Open cart, ${hydrated ? count : 0} items`}
          >
            <BagIcon />
            {hydrated && count > 0 && (
              <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-on-accent">
                {count}
              </span>
            )}
          </button>
          <Link href={href(brand.id, "/menu")} className={buttonStyles({ size: "sm", className: "hidden h-11 px-5 md:inline-flex" })}>
            Order now
          </Link>
          <button
            className="grid size-11 place-items-center rounded-full lg:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="border-t border-line/70 px-5 pb-8 pt-5 lg:hidden" aria-label="Mobile">
          <BrandSwitch className="mb-4 w-full sm:hidden" />
          {nav.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="block border-b border-line/60 py-4 font-display text-4xl">
              {l.label}
            </Link>
          ))}
          <Link href={href(brand.id, "/menu")} onClick={() => setMobileOpen(false)} className={buttonStyles({ size: "lg", className: "mt-6 w-full" })}>
            Order now
          </Link>
        </nav>
      )}
    </header>
  );
}

type NavItem = { href: string; label: string };

function ActiveNavLinks({ items }: { items: NavItem[] }) {
  return <NavLinks items={items} pathname={usePathname()} />;
}

function NavLinks({ items, pathname }: { items: NavItem[]; pathname: string | null }) {
  return items.map((l) => (
    <Link
      key={l.href}
      href={l.href}
      className={cn(
        "rounded-full px-4 py-2 text-sm font-semibold transition-colors in-data-[brand=grill]:uppercase in-data-[brand=grill]:tracking-wider",
        l.href === pathname ? "text-accent" : "text-fg/70 hover:text-fg",
      )}
    >
      {l.label}
    </Link>
  ));
}

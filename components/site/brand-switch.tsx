"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { useBrand } from "@/components/brand-context";
import { BRANDS, counterpartPath, href, type BrandId } from "@/lib/brand";
import { cn } from "@/lib/utils";

const WIPE_COLOR: Record<BrandId, string> = { grill: "#0b0908", brew: "#f3eadc" };

/**
 * The Grill ⇄ Brew switcher. Clicking the other brand floods the screen with
 * its colour from the button outward, then navigates to the same page there.
 */
export function BrandSwitch({ className }: { className?: string }) {
  return (
    // usePathname is request data, so it lives inside Suspense.
    <Suspense fallback={<Switch target={null} className={className} />}>
      <SwitchWithPath className={className} />
    </Suspense>
  );
}

function SwitchWithPath({ className }: { className?: string }) {
  const brand = useBrand();
  const pathname = usePathname();
  return <Switch target={counterpartPath(pathname, brand.id)} className={className} />;
}

function Switch({ target, className }: { target: string | null; className?: string }) {
  const brand = useBrand();
  const router = useRouter();
  const [wipe, setWipe] = useState<{ x: number; y: number; to: BrandId } | null>(null);

  const go = (to: BrandId, e: React.MouseEvent) => {
    if (to === brand.id) return;
    const dest = target ?? href(to, "/");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return router.push(dest, { scroll: false });
    }
    setWipe({ x: e.clientX, y: e.clientY, to });
    router.prefetch(dest);
    setTimeout(() => {
      // The wipe covers the screen, so jump to the top before the new brand appears.
      window.scrollTo({ top: 0, behavior: "instant" });
      router.push(dest, { scroll: false });
    }, 420);
  };

  return (
    <>
      <div
        role="radiogroup"
        aria-label="Switch between Love n' Grill and Love n' Brew"
        className={cn("relative grid grid-cols-2 rounded-full border border-line bg-surface p-1 text-sm font-bold", className)}
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-accent transition-transform duration-300 ease-out",
            brand.id === "brew" && "translate-x-full",
          )}
        />
        {(["grill", "brew"] as const).map((id) => {
          const active = id === brand.id;
          return (
            <button
              key={id}
              role="radio"
              aria-checked={active}
              onClick={(e) => go(id, e)}
              className={cn(
                "relative z-10 flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors sm:px-4",
                active ? "text-on-accent" : "text-muted hover:text-fg",
              )}
            >
              <span aria-hidden>{BRANDS[id].switchEmoji}</span>
              {BRANDS[id].switchLabel}
            </button>
          );
        })}
      </div>

      {wipe && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[100] animate-wipe"
          style={{ background: WIPE_COLOR[wipe.to], ["--x" as string]: `${wipe.x}px`, ["--y" as string]: `${wipe.y}px` }}
        />
      )}
    </>
  );
}

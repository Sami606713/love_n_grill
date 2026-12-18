"use client";
// Libraries
import Link from "next/link";
import { useEffect } from "react";
import { buttonStyles } from "@/components/ui/button";
import { BagIcon, CloseIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { FoodImage } from "@/components/menu/food-image";
import { useBrand } from "@/components/brand-context";
import { href } from "@/lib/brand";
import { cartCount, cartSubtotal, useCart } from "@/lib/cart-store";
import { formatPKR } from "@/lib/pricing";

export function CartDrawer() {
  const { lines, isOpen, close, setQuantity } = useCart();
  const brand = useBrand();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  if (!isOpen) return null;
  const subtotal = cartSubtotal(lines);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="cart-title">
      <button className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={close} aria-label="Close cart" />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-surface shadow-pop">
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <h2 id="cart-title" className="text-2xl">Your order <span className="font-sans text-base font-semibold text-muted">({cartCount(lines)})</span></h2>
          <button onClick={close} className="grid size-10 place-items-center rounded-full hover:bg-white/5" aria-label="Close cart">
            <CloseIcon />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="grid size-20 place-items-center rounded-full bg-accent/10 text-accent shadow-card">
              <BagIcon width={32} height={32} />
            </div>
            <p className="mt-6 font-display text-2xl">{brand.id === "grill" ? "The grill is waiting" : "Your cup is empty"}</p>
            <p className="mt-2 text-muted">Add something from the menu to get started.</p>
            <Link href={href(brand.id, "/menu")} onClick={close} className={buttonStyles({ className: "mt-6" })}>
              Browse the menu
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line/60 overflow-y-auto px-6">
              {lines.map((l) => (
                <li key={l.key} className="flex gap-4 py-5">
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-bg">
                    <FoodImage src={l.image} alt={l.name} sizes="80px" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-3">
                      <p className="font-bold leading-snug">{l.name}</p>
                      <p className="shrink-0 font-semibold">{formatPKR(l.unitPrice * l.quantity)}</p>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {[l.variantLabel, ...l.modifierLabels].filter(Boolean).join(" · ")}
                    </p>
                    {l.note && <p className="mt-1 text-sm italic text-muted/80">&ldquo;{l.note}&rdquo;</p>}
                    <div className="mt-3 flex items-center rounded-full border border-line w-fit">
                      <button className="grid size-9 place-items-center" onClick={() => setQuantity(l.key, l.quantity - 1)} aria-label={`Decrease ${l.name}`}>
                        <MinusIcon width={16} height={16} />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{l.quantity}</span>
                      <button className="grid size-9 place-items-center" onClick={() => setQuantity(l.key, l.quantity + 1)} aria-label={`Increase ${l.name}`}>
                        <PlusIcon width={16} height={16} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-6 py-5">
              <div className="flex items-center justify-between text-lg">
                <span className="text-muted">Subtotal</span>
                <span className="font-bold">{formatPKR(subtotal)}</span>
              </div>
              <p className="mt-1 text-sm text-muted">Delivery fee is added at checkout.</p>
              <Link href={href(brand.id, "/checkout")} onClick={close} className={buttonStyles({ size: "lg", className: "mt-5 w-full" })}>
                Checkout · {formatPKR(subtotal)}
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

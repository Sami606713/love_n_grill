"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { CloseIcon, FlameIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { FoodImage } from "@/components/menu/food-image";
import { useCart } from "@/lib/cart-store";
import { formatPKR, modifierPrice, unitPrice } from "@/lib/pricing";
import type { MenuItem } from "@/lib/types";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

export function ItemSheet() {
  const item = useUI((s) => s.activeItem);
  const close = useUI((s) => s.closeItem);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [item, close]);

  if (!item) return null;
  // key resets the form state whenever a different item opens
  return <SheetBody key={item.id} item={item} onClose={close} />;
}

function defaultVariantId(item: MenuItem) {
  if (!item.variants.length) return null;
  // Prefer "Medium" (most ordered size) when it exists.
  return (item.variants.find((v) => v.label === "Medium") ?? item.variants[0]).id;
}

function SheetBody({ item, onClose }: { item: MenuItem; onClose: () => void }) {
  const add = useCart((s) => s.add);
  const addHandler = useUI((s) => s.addHandler);
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<number | null>(defaultVariantId(item));
  const [selected, setSelected] = useState<number[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [showErrors, setShowErrors] = useState(false);

  const variant = item.variants.find((v) => v.id === variantId) ?? null;
  const allOptions = useMemo(() => item.modifierGroups.flatMap((g) => g.options), [item]);
  const chosen = allOptions.filter((o) => selected.includes(o.id));
  const price = unitPrice(item, variant, chosen);

  const missingGroups = item.modifierGroups.filter(
    (g) => g.options.filter((o) => selected.includes(o.id)).length < g.minSelect,
  );

  const toggle = (groupId: number, optionId: number) => {
    const group = item.modifierGroups.find((g) => g.id === groupId)!;
    const groupIds = group.options.map((o) => o.id);
    setSelected((prev) => {
      if (group.maxSelect === 1) return [...prev.filter((id) => !groupIds.includes(id)), optionId];
      return prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId];
    });
  };

  const handleAdd = async () => {
    if (missingGroups.length) {
      setShowErrors(true);
      return;
    }
    if (addHandler) {
      // Table QR app: goes to the shared table cart on the server.
      setSaving(true);
      setAddError(null);
      const err = await addHandler({ itemId: item.id, variantId, modifierIds: selected, quantity, note });
      setSaving(false);
      if (err) return setAddError(err);
      return onClose();
    }
    add({
      itemId: item.id,
      slug: item.slug,
      name: item.name,
      image: item.image,
      variantId,
      variantLabel: variant?.label ?? null,
      modifierIds: selected,
      modifierLabels: chosen.map((o) => o.label),
      unitPrice: price,
      quantity,
      note,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-labelledby="item-sheet-title">
      <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-label="Close" />

      <div className="relative flex max-h-[92dvh] w-full max-w-2xl animate-rise flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-pop md:rounded-3xl">
        <div className="relative h-60 shrink-0 overflow-hidden bg-bg md:h-72">
          <FoodImage src={item.image} alt={item.name} sizes="(max-width: 768px) 100vw, 672px" />
          <div className="absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent" />
          <button
            onClick={onClose}
            className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-bg/70 backdrop-blur hover:bg-bg"
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="overflow-y-auto px-6 pb-6 md:px-8">
          <div className="flex flex-wrap items-center gap-2">
            {item.tag && <span className="eyebrow">{item.tag}</span>}
            {item.isSpicy && (
              <span className="inline-flex items-center gap-1 rounded-full bg-danger/20 px-2.5 py-1 text-xs font-bold text-danger">
                <FlameIcon width={14} height={14} /> Spicy
              </span>
            )}
          </div>
          <h2 id="item-sheet-title" className="mt-2 text-4xl leading-tight">{item.name}</h2>
          {item.description && <p className="mt-3 text-lg text-muted">{item.description}</p>}

          {item.variants.length > 0 && (
            <fieldset className="mt-7">
              <legend className="mb-3 font-bold">Choose size</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {item.variants.map((v) => (
                  <label
                    key={v.id}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-3 text-center transition-all",
                      v.id === variantId ? "border-accent bg-accent/10 ring-2 ring-accent" : "border-line hover:border-fg/30",
                    )}
                  >
                    <input type="radio" name="variant" className="sr-only" checked={v.id === variantId} onChange={() => setVariantId(v.id)} />
                    <span className="block font-bold">{v.label}</span>
                    <span className="text-sm text-muted">{formatPKR(v.price)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {item.modifierGroups.map((g) => {
            const single = g.maxSelect === 1;
            const invalid = showErrors && missingGroups.includes(g);
            return (
              <fieldset key={g.id} className="mt-7">
                <legend className="mb-3 flex items-center gap-2 font-bold">
                  {g.name}
                  {g.minSelect > 0 ? (
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] uppercase tracking-wider", invalid ? "bg-danger text-fg" : "bg-line text-muted")}>
                      Required
                    </span>
                  ) : (
                    <span className="text-sm font-normal text-muted">Optional</span>
                  )}
                </legend>
                <div className={cn("grid gap-2", single ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1")}>
                  {g.options.map((o) => {
                    const on = selected.includes(o.id);
                    const extra = modifierPrice(o, variant);
                    return (
                      <label
                        key={o.id}
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-all",
                          on ? "border-accent bg-accent/10" : "border-line hover:border-fg/30",
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type={single ? "radio" : "checkbox"}
                            name={`group-${g.id}`}
                            checked={on}
                            onChange={() => toggle(g.id, o.id)}
                            className="size-4 accent-[var(--b-accent)]"
                          />
                          {o.label}
                        </span>
                        {extra > 0 && <span className="text-sm text-muted">+{formatPKR(extra)}</span>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}

          <label className="mt-7 block">
            <span className="font-bold">Special instructions</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 200))}
              rows={2}
              placeholder="e.g. less spicy, no onions"
              className="mt-3 w-full resize-none rounded-xl border border-line bg-bg px-4 py-3 placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </label>
        </div>

        {addError && <p className="bg-danger/15 px-6 py-2 text-sm text-danger">{addError}</p>}
        <div className="flex items-center gap-3 border-t border-line bg-surface/95 px-6 py-4 md:px-8">
          <div className="flex items-center rounded-full border border-line">
            <button className="grid size-11 place-items-center" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">
              <MinusIcon />
            </button>
            <span className="w-8 text-center text-lg font-bold" aria-live="polite">{quantity}</span>
            <button className="grid size-11 place-items-center" onClick={() => setQuantity((q) => Math.min(50, q + 1))} aria-label="Increase quantity">
              <PlusIcon />
            </button>
          </div>
          <Button size="lg" className="flex-1 justify-between" onClick={handleAdd} disabled={!item.isAvailable || saving}>
            <span>{!item.isAvailable ? "Sold out" : saving ? "Adding…" : addHandler ? "Add to table" : "Add to order"}</span>
            <span>{formatPKR(price * quantity)}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

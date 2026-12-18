import type { MenuItem, ModifierOption, Variant } from "@/lib/types";

/** Shared by the browser (display) and the server (the real calculation). */

export function startingPrice(item: MenuItem): number {
  if (item.variants.length) return Math.min(...item.variants.map((v) => v.price));
  return item.basePrice ?? 0;
}

export function modifierPrice(option: ModifierOption, variant: Variant | null): number {
  if (variant && option.variantPrices && option.variantPrices[variant.label] != null) {
    return option.variantPrices[variant.label];
  }
  return option.price;
}

export function unitPrice(item: MenuItem, variant: Variant | null, selected: ModifierOption[]): number {
  const base = variant ? variant.price : (item.basePrice ?? 0);
  return base + selected.reduce((sum, o) => sum + modifierPrice(o, variant), 0);
}

export const formatPKR = (amount: number) => `Rs ${amount.toLocaleString("en-PK")}`;

/**
 * ETA v1: stations cook in parallel, so the slowest item sets the base time.
 * Each order already in the queue adds a little extra.
 */
export function estimateMinutes(prepMinutes: number[], ordersInQueue: number): number {
  const slowest = prepMinutes.length ? Math.max(...prepMinutes) : 10;
  const queueDelay = Math.min(ordersInQueue * 2, 25);
  return slowest + queueDelay + 3; // +3 for packing / plating
}

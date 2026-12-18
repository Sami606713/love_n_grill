import "server-only";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { OrderModifierSnapshot } from "@/lib/db/schema";
import { getMenu } from "@/lib/menu";
import { estimateMinutes, modifierPrice, unitPrice } from "@/lib/pricing";

export type LineInput = {
  itemId: number;
  variantId: number | null;
  modifierIds: number[];
  quantity: number;
  note: string | null;
};

export type BuiltLine = {
  itemId: number;
  stationId: number | null;
  name: string;
  variantLabel: string | null;
  modifiers: OrderModifierSnapshot[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  note: string | null;
  prepMinutes: number;
};

/**
 * Turn cart lines into priced order lines using the current menu.
 * Prices are always calculated here, never taken from the browser.
 */
export async function buildOrderLines(lines: LineInput[]): Promise<{ ok: true; lines: BuiltLine[] } | { ok: false; error: string }> {
  const menu = await getMenu();
  const itemsById = new Map(menu.flatMap((c) => c.items).map((i) => [i.id, i]));
  const built: BuiltLine[] = [];

  for (const line of lines) {
    const item = itemsById.get(line.itemId);
    if (!item) return { ok: false, error: "An item in the cart is no longer on the menu. Please remove it." };
    if (!item.isAvailable) return { ok: false, error: `${item.name} is sold out right now. Please remove it.` };

    const variant = line.variantId ? (item.variants.find((v) => v.id === line.variantId) ?? null) : null;
    if (item.variants.length && !variant) return { ok: false, error: `Please choose a size for ${item.name}.` };

    const allOptions = item.modifierGroups.flatMap((g) => g.options.map((o) => ({ ...o, group: g })));
    const chosen = [];
    for (const id of line.modifierIds) {
      const o = allOptions.find((x) => x.id === id);
      if (!o) return { ok: false, error: `An option for ${item.name} is no longer available.` };
      chosen.push(o);
    }
    for (const group of item.modifierGroups) {
      const count = chosen.filter((o) => o.group.id === group.id).length;
      if (count < group.minSelect) return { ok: false, error: `Please choose: ${group.name.toLowerCase()} for ${item.name}.` };
      if (group.maxSelect != null && count > group.maxSelect) return { ok: false, error: `Too many options chosen for ${item.name}.` };
    }

    const price = unitPrice(item, variant, chosen);
    built.push({
      itemId: item.id,
      stationId: item.stationId,
      name: item.name,
      variantLabel: variant?.label ?? null,
      modifiers: chosen.map((o) => ({ groupName: o.group.name, label: o.label, price: modifierPrice(o, variant) })),
      unitPrice: price,
      quantity: line.quantity,
      lineTotal: price * line.quantity,
      note: line.note || null,
      prepMinutes: item.prepMinutes,
    });
  }
  return { ok: true, lines: built };
}

const ACTIVE = ["placed", "accepted", "preparing"] as const;

/** ETA from the slowest item plus how busy the kitchen is right now. */
export async function estimateEta(lines: BuiltLine[], extraMinutes = 0) {
  const queue = await db.$count(schema.orders, inArray(schema.orders.status, [...ACTIVE]));
  return estimateMinutes(lines.map((l) => l.prepMinutes), queue) + extraMinutes;
}

/** Strip helper fields before inserting into order_items. */
export const toOrderItemRows = (orderId: string, lines: BuiltLine[]) =>
  lines.map((l) => ({
    orderId,
    itemId: l.itemId,
    stationId: l.stationId,
    name: l.name,
    variantLabel: l.variantLabel,
    modifiers: l.modifiers,
    unitPrice: l.unitPrice,
    quantity: l.quantity,
    lineTotal: l.lineTotal,
    note: l.note,
  }));

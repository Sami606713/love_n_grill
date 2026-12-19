"use server";

import { randomBytes } from "node:crypto";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { dishSchema, type DishInput } from "@/lib/menu-schema";
import { assertPermission } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { publish } from "@/lib/realtime";

/* Validation rules live in lib/menu-schema.ts (shared with the form). */
export type { DishInput } from "@/lib/menu-schema";

const slugify = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "dish";

async function changed() {
  // Website, table QR menus and kitchen all refresh.
  updateTag("menu");
  await publish(["menu", "kitchen"]);
  refresh();
}

/* ───────────── Create / update ───────────── */

export async function saveDish(input: DishInput): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  await assertPermission("menu.manage");
  const parsed = dishSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form" };
  const d = parsed.data;

  const [cat] = await db.select({ id: schema.menuCategories.id }).from(schema.menuCategories).where(eq(schema.menuCategories.id, d.categoryId));
  if (!cat) return { ok: false, error: "That category no longer exists" };

  const fields = {
    name: d.name,
    description: d.description,
    categoryId: d.categoryId,
    stationId: d.stationId,
    image: d.image,
    tag: d.tag || null,
    basePrice: d.variants.length ? null : d.basePrice,
    prepMinutes: d.prepMinutes,
    isPopular: d.isPopular,
    isSpicy: d.isSpicy,
    isAvailable: d.isAvailable,
  };

  const id = await db.transaction(async (tx) => {
    let itemId = d.id;
    if (itemId) {
      const [exists] = await tx.select({ id: schema.menuItems.id }).from(schema.menuItems).where(eq(schema.menuItems.id, itemId));
      if (!exists) throw new Error("Dish not found");
      await tx.update(schema.menuItems).set(fields).where(eq(schema.menuItems.id, itemId));
    } else {
      // Unique slug and an internal code for new dishes.
      let slug = slugify(d.name);
      const [clash] = await tx.select({ id: schema.menuItems.id }).from(schema.menuItems).where(eq(schema.menuItems.slug, slug));
      if (clash) slug = `${slug}-${randomBytes(2).toString("hex")}`;
      const [row] = await tx
        .insert(schema.menuItems)
        .values({ ...fields, slug, code: `custom-${randomBytes(4).toString("hex")}`, sortOrder: 999 })
        .returning({ id: schema.menuItems.id });
      itemId = row.id;
    }

    /* Sizes: update kept ones, add new ones, remove deleted ones (keeps ids stable for open carts). */
    const keepVariantIds = d.variants.flatMap((v) => (v.id ? [v.id] : []));
    await tx
      .delete(schema.itemVariants)
      .where(keepVariantIds.length ? and(eq(schema.itemVariants.itemId, itemId), notInArray(schema.itemVariants.id, keepVariantIds)) : eq(schema.itemVariants.itemId, itemId));
    for (const [i, v] of d.variants.entries()) {
      if (v.id) await tx.update(schema.itemVariants).set({ label: v.label, price: v.price, sortOrder: i }).where(and(eq(schema.itemVariants.id, v.id), eq(schema.itemVariants.itemId, itemId)));
      else await tx.insert(schema.itemVariants).values({ itemId, label: v.label, price: v.price, sortOrder: i });
    }

    /* Option groups and their options, same approach. */
    const keepGroupIds = d.groups.flatMap((g) => (g.id ? [g.id] : []));
    const oldGroups = await tx.select({ id: schema.modifierGroups.id }).from(schema.modifierGroups).where(eq(schema.modifierGroups.itemId, itemId));
    const dropGroups = oldGroups.map((g) => g.id).filter((gid) => !keepGroupIds.includes(gid));
    if (dropGroups.length) await tx.delete(schema.modifierGroups).where(inArray(schema.modifierGroups.id, dropGroups));

    for (const [gi, g] of d.groups.entries()) {
      const groupValues = { kind: g.kind, name: g.name, minSelect: g.required ? 1 : 0, maxSelect: g.kind === "flavor" ? 1 : null, sortOrder: gi };
      let groupId = g.id;
      if (groupId) await tx.update(schema.modifierGroups).set(groupValues).where(and(eq(schema.modifierGroups.id, groupId), eq(schema.modifierGroups.itemId, itemId)));
      else groupId = (await tx.insert(schema.modifierGroups).values({ itemId, ...groupValues }).returning({ id: schema.modifierGroups.id }))[0].id;

      const keepOpt = g.options.flatMap((o) => (o.id ? [o.id] : []));
      await tx
        .delete(schema.modifiers)
        .where(keepOpt.length ? and(eq(schema.modifiers.groupId, groupId), notInArray(schema.modifiers.id, keepOpt)) : eq(schema.modifiers.groupId, groupId));
      for (const [oi, o] of g.options.entries()) {
        const optValues = { label: o.label, price: o.price, variantPrices: d.variants.length && o.variantPrices ? o.variantPrices : null, sortOrder: oi };
        if (o.id) await tx.update(schema.modifiers).set(optValues).where(and(eq(schema.modifiers.id, o.id), eq(schema.modifiers.groupId, groupId)));
        else await tx.insert(schema.modifiers).values({ groupId, ...optValues });
      }
    }
    return itemId;
  });

  await changed();
  return { ok: true, id };
}

/* ───────────── Quick actions ───────────── */

export async function setDishHidden(id: number, isHidden: boolean) {
  await assertPermission("menu.manage");
  await db.update(schema.menuItems).set({ isHidden }).where(eq(schema.menuItems.id, id));
  await changed();
}

export async function setDishAvailable(id: number, isAvailable: boolean) {
  await assertPermission("menu.manage");
  await db.update(schema.menuItems).set({ isAvailable }).where(eq(schema.menuItems.id, id));
  await changed();
}

export async function duplicateDish(id: number): Promise<{ ok: boolean; id?: number }> {
  await assertPermission("menu.manage");
  const [item] = await db.select().from(schema.menuItems).where(eq(schema.menuItems.id, id));
  if (!item) return { ok: false };
  const [variants, groups] = await Promise.all([
    db.select().from(schema.itemVariants).where(eq(schema.itemVariants.itemId, id)),
    db.select().from(schema.modifierGroups).where(eq(schema.modifierGroups.itemId, id)),
  ]);
  const mods = groups.length ? await db.select().from(schema.modifiers).where(inArray(schema.modifiers.groupId, groups.map((g) => g.id))) : [];

  const res = await saveDish({
    name: `${item.name} (copy)`.slice(0, 80),
    description: item.description,
    categoryId: item.categoryId,
    stationId: item.stationId,
    image: item.image,
    tag: item.tag ?? "",
    basePrice: item.basePrice,
    prepMinutes: item.prepMinutes,
    isPopular: false,
    isSpicy: item.isSpicy,
    isAvailable: false, // copies start switched off until reviewed
    variants: variants.map((v) => ({ label: v.label, price: v.price })),
    groups: groups.map((g) => ({
      kind: g.kind,
      name: g.name,
      required: g.minSelect > 0,
      options: mods.filter((m) => m.groupId === g.id).map((m) => ({ label: m.label, price: m.price, variantPrices: m.variantPrices })),
    })),
  });
  return res.ok ? { ok: true, id: res.id } : { ok: false };
}

import "server-only";
import { asc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { BREW_CATEGORIES } from "@/lib/brand";

/** Shapes for the menu editor (shared with the browser). */
export type AdminOption = { id?: number; label: string; price: number; variantPrices: Record<string, number> | null };
export type AdminGroup = { id?: number; kind: "addon" | "flavor"; name: string; required: boolean; options: AdminOption[] };
export type AdminVariant = { id?: number; label: string; price: number };
export type AdminDish = {
  id: number;
  name: string;
  description: string;
  categoryId: number;
  categoryName: string;
  brand: "grill" | "brew";
  stationId: number | null;
  image: string | null;
  tag: string | null;
  basePrice: number | null;
  prepMinutes: number;
  isPopular: boolean;
  isSpicy: boolean;
  isAvailable: boolean;
  isHidden: boolean;
  variants: AdminVariant[];
  groups: AdminGroup[];
};
export type MenuAdminData = {
  dishes: AdminDish[];
  categories: { id: number; name: string; brand: "grill" | "brew" }[];
  stations: { id: number; name: string }[];
};

/** Everything the editor needs, including hidden and sold-out dishes. Not cached. */
export async function getMenuForAdmin(): Promise<MenuAdminData> {
  const [cats, items, variants, groups, mods, stations] = await Promise.all([
    db.select().from(schema.menuCategories).orderBy(asc(schema.menuCategories.sortOrder)),
    db.select().from(schema.menuItems).orderBy(asc(schema.menuItems.sortOrder)),
    db.select().from(schema.itemVariants).orderBy(asc(schema.itemVariants.sortOrder)),
    db.select().from(schema.modifierGroups).orderBy(asc(schema.modifierGroups.sortOrder)),
    db.select().from(schema.modifiers).orderBy(asc(schema.modifiers.sortOrder)),
    db.select({ id: schema.stations.id, name: schema.stations.name }).from(schema.stations).orderBy(asc(schema.stations.id)),
  ]);
  const brandOf = (slug: string) => (BREW_CATEGORIES.includes(slug) ? "brew" : "grill") as "grill" | "brew";
  const catById = new Map(cats.map((c) => [c.id, c]));
  // Same order as the menu: category order, then dish order within it.
  items.sort((a, b) => (catById.get(a.categoryId)?.sortOrder ?? 0) - (catById.get(b.categoryId)?.sortOrder ?? 0) || a.sortOrder - b.sortOrder);

  return {
    categories: cats.map((c) => ({ id: c.id, name: c.name, brand: brandOf(c.slug) })),
    stations,
    dishes: items.map((it) => {
      const cat = catById.get(it.categoryId);
      return {
        id: it.id,
        name: it.name,
        description: it.description,
        categoryId: it.categoryId,
        categoryName: cat?.name ?? "—",
        brand: brandOf(cat?.slug ?? ""),
        stationId: it.stationId,
        image: it.image,
        tag: it.tag,
        basePrice: it.basePrice,
        prepMinutes: it.prepMinutes,
        isPopular: it.isPopular,
        isSpicy: it.isSpicy,
        isAvailable: it.isAvailable,
        isHidden: it.isHidden,
        variants: variants.filter((v) => v.itemId === it.id).map((v) => ({ id: v.id, label: v.label, price: v.price })),
        groups: groups
          .filter((g) => g.itemId === it.id)
          .map((g) => ({
            id: g.id,
            kind: g.kind,
            name: g.name,
            required: g.minSelect > 0,
            options: mods
              .filter((m) => m.groupId === g.id)
              .map((m) => ({ id: m.id, label: m.label, price: m.price, variantPrices: m.variantPrices })),
          })),
      };
    }),
  };
}

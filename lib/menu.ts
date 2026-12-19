import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/lib/db";
import type { MenuCategory, MenuItem, RestaurantSettings } from "@/lib/types";

/** Full menu, grouped by category. Cached; invalidated with the "menu" tag. */
export async function getMenu(): Promise<MenuCategory[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("menu");

  const [categories, items, variants, groups, mods] = await Promise.all([
    db.select().from(schema.menuCategories).where(eq(schema.menuCategories.isActive, true)).orderBy(asc(schema.menuCategories.sortOrder)),
    // Hidden dishes are off the menu (kept only for order history).
    db.select().from(schema.menuItems).where(eq(schema.menuItems.isHidden, false)).orderBy(asc(schema.menuItems.sortOrder)),
    db.select().from(schema.itemVariants).orderBy(asc(schema.itemVariants.sortOrder)),
    db.select().from(schema.modifierGroups).orderBy(asc(schema.modifierGroups.sortOrder)),
    db.select().from(schema.modifiers).orderBy(asc(schema.modifiers.sortOrder)),
  ]);

  const toItem = (it: (typeof items)[number], categorySlug: string): MenuItem => ({
    id: it.id,
    slug: it.slug,
    categorySlug,
    stationId: it.stationId,
    name: it.name,
    nameUr: it.nameUr,
    description: it.description,
    image: it.image,
    tag: it.tag,
    basePrice: it.basePrice,
    prepMinutes: it.prepMinutes,
    isPopular: it.isPopular,
    isSpicy: it.isSpicy,
    isAvailable: it.isAvailable,
    variants: variants.filter((v) => v.itemId === it.id).map((v) => ({ id: v.id, label: v.label, price: v.price })),
    modifierGroups: groups
      .filter((g) => g.itemId === it.id)
      .map((g) => ({
        id: g.id,
        kind: g.kind,
        name: g.name,
        minSelect: g.minSelect,
        maxSelect: g.maxSelect,
        options: mods
          .filter((m) => m.groupId === g.id)
          .map((m) => ({ id: m.id, label: m.label, price: m.price, variantPrices: m.variantPrices })),
      })),
  });

  return categories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    nameUr: c.nameUr,
    icon: c.icon,
    items: items.filter((i) => i.categoryId === c.id).map((i) => toItem(i, c.slug)),
  }));
}

export async function getSettings(): Promise<RestaurantSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  const [row] = await db.select().from(schema.settings).limit(1);
  if (!row) throw new Error("Settings missing. Run `npm run db:seed`.");
  return { ...row, pausedUntil: row.pausedUntil?.toISOString() ?? null };
}

export async function getDeliveryZones() {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  return db
    .select({ id: schema.deliveryZones.id, name: schema.deliveryZones.name, fee: schema.deliveryZones.fee, minOrder: schema.deliveryZones.minOrder })
    .from(schema.deliveryZones)
    .where(eq(schema.deliveryZones.isActive, true));
}

/** Guest Wi-Fi details. Only sent to phones that joined a table. */
export async function getWifi(): Promise<{ ssid: string; password: string; security: string } | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  const [row] = await db
    .select({ ssid: schema.settings.wifiSsid, password: schema.settings.wifiPassword, security: schema.settings.wifiSecurity })
    .from(schema.settings)
    .limit(1);
  if (!row?.ssid) return null;
  return { ssid: row.ssid, password: row.password ?? "", security: row.security };
}

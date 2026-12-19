/**
 * Seeds the database with Love n' Grill's real menu (taken from the current
 * lovengrill.pk website) plus restaurant settings and starter delivery zones.
 *
 * Only for an empty database. Orders can never be deleted, and re-seeding the
 * menu would orphan their history, so the script refuses once any order exists.
 * After launch, change the menu from the admin panel instead.
 * Usage: npm run db:seed
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import * as s from "../lib/db/schema";
import { DEFAULT_HOURS } from "../lib/hours";

type SeedAddon = { label: string; price?: number; variantPrices?: { label: string; price: number }[] };
type SeedItem = {
  id: string;
  name: string;
  desc?: string;
  tag?: string;
  image?: string;
  price?: number;
  variants?: { label: string; price: number }[];
  addons?: SeedAddon[];
  flavors?: string[];
  flavorRequired?: boolean;
  popular?: boolean;
  spicy?: boolean;
};
type SeedCategory = { name: string; icon: string; items: SeedItem[] };

const menu: SeedCategory[] = JSON.parse(readFileSync("data/seed-menu.json", "utf8"));

/** Which kitchen station cooks each category, and default prep minutes. */
const categoryConfig: Record<string, { station: string; prep: number; nameUr: string }> = {
  Pizzas: { station: "oven", prep: 15, nameUr: "پیزا" },
  "Beef Burgers": { station: "grill", prep: 10, nameUr: "بیف برگر" },
  "Chicken Burgers": { station: "fryer", prep: 8, nameUr: "چکن برگر" },
  Wraps: { station: "grill", prep: 8, nameUr: "ریپس" },
  Wings: { station: "fryer", prep: 12, nameUr: "ونگز" },
  Fries: { station: "fryer", prep: 5, nameUr: "فرائز" },
  "Nuggets & Shots": { station: "fryer", prep: 7, nameUr: "نگٹس" },
  Broast: { station: "fryer", prep: 14, nameUr: "بروسٹ" },
  "Fish Meal": { station: "fryer", prep: 12, nameUr: "فش" },
  Pasta: { station: "kitchen", prep: 12, nameUr: "پاستا" },
  Rice: { station: "kitchen", prep: 12, nameUr: "چاول" },
  Noodles: { station: "kitchen", prep: 10, nameUr: "نوڈلز" },
  Soups: { station: "kitchen", prep: 8, nameUr: "سوپ" },
  "Cold Drinks": { station: "bar", prep: 1, nameUr: "کولڈ ڈرنکس" },
  Drinks: { station: "bar", prep: 5, nameUr: "مشروبات" },
  "Ice Cream": { station: "bar", prep: 3, nameUr: "آئس کریم" },
  Desserts: { station: "bar", prep: 8, nameUr: "میٹھا" },
  Deals: { station: "kitchen", prep: 18, nameUr: "ڈیلز" },
};

const slugify = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
  const db = drizzle(pool, { schema: s });

  const [{ count }] = (await db.execute(sql`SELECT COUNT(*)::int AS count FROM orders`)).rows as { count: number }[];
  if (count > 0) {
    console.error(`Refusing to seed: ${count} orders exist. Orders are permanent, so the menu can't be reset now.`);
    await pool.end();
    process.exit(1);
  }

  await db.transaction(async (tx) => {
    // Plain DELETEs (not TRUNCATE … CASCADE): a cascade would reach the order
    // tables, which the database refuses to empty (orders are permanent).
    for (const table of ["modifiers", "modifier_groups", "item_variants", "session_cart_items", "menu_items", "menu_categories", "stations", "delivery_zones", "settings"]) {
      await tx.execute(sql.raw(`DELETE FROM ${table}`));
      if (table !== "settings") await tx.execute(sql.raw(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), 1, false)`));
    }

    await tx.insert(s.settings).values({
      id: 1,
      name: "Love n' Grill",
      tagline: "Pizzas, burgers, deals & more — forged over open flame and served with soul.",
      phone: "+92 319 9921117",
      whatsapp: "923199921117",
      email: "lovengrill41@gmail.com",
      address: "G.T. Road, Pandak, Haripur, Khyber Pakhtunkhwa",
      hours: "Mon – Sun · 10 AM – 1 AM",
      latitude: "33.9943992",
      longitude: "72.9378945",
      instagram: "https://instagram.com/lovengrill",
      tiktok: "https://www.tiktok.com/@lovengrill",
      taxPercent: 0,
      openingHours: DEFAULT_HOURS,
    });

    const stationRows = await tx
      .insert(s.stations)
      .values([
        { slug: "oven", name: "Pizza Oven" },
        { slug: "grill", name: "Grill" },
        { slug: "fryer", name: "Fryer" },
        { slug: "kitchen", name: "Hot Kitchen" },
        { slug: "bar", name: "Drinks & Desserts" },
      ])
      .returning();
    const stationId = Object.fromEntries(stationRows.map((r) => [r.slug, r.id]));

    // TODO(owner): confirm real delivery areas, fees and minimum order.
    await tx.insert(s.deliveryZones).values([
      { name: "Pandak (nearby)", fee: 0, minOrder: 800 },
      { name: "Haripur City", fee: 150, minOrder: 1200 },
      { name: "Outskirts / G.T. Road", fee: 250, minOrder: 1500 },
    ]);

    const usedSlugs = new Set<string>();
    let itemCount = 0;

    for (const [ci, cat] of menu.entries()) {
      const cfg = categoryConfig[cat.name] ?? { station: "kitchen", prep: 10, nameUr: "" };
      const [category] = await tx
        .insert(s.menuCategories)
        .values({ slug: slugify(cat.name), name: cat.name, nameUr: cfg.nameUr, icon: cat.icon, sortOrder: ci })
        .returning();

      for (const [ii, it] of cat.items.entries()) {
        let slug = slugify(it.name);
        if (usedSlugs.has(slug)) slug = `${slug}-${slugify(cat.name)}`;
        usedSlugs.add(slug);

        const [item] = await tx
          .insert(s.menuItems)
          .values({
            categoryId: category.id,
            stationId: stationId[cfg.station],
            code: it.id,
            slug,
            name: it.name,
            description: it.desc ?? "",
            image: it.image || null,
            tag: it.tag || null,
            basePrice: it.variants?.length ? null : (it.price ?? 0),
            prepMinutes: cfg.prep,
            isPopular: !!it.popular,
            isSpicy: !!it.spicy,
            sortOrder: ii,
          })
          .returning();
        itemCount++;

        if (it.variants?.length) {
          await tx.insert(s.itemVariants).values(
            it.variants.map((v, vi) => ({ itemId: item.id, label: v.label, price: v.price, sortOrder: vi })),
          );
        }

        if (it.flavors?.length) {
          const [group] = await tx
            .insert(s.modifierGroups)
            .values({
              itemId: item.id,
              kind: "flavor",
              name: "Choose flavour",
              minSelect: it.flavorRequired === false ? 0 : 1,
              maxSelect: 1,
              sortOrder: 0,
            })
            .returning();
          await tx
            .insert(s.modifiers)
            .values(it.flavors.map((f, fi) => ({ groupId: group.id, label: f, price: 0, sortOrder: fi })));
        }

        if (it.addons?.length) {
          const [group] = await tx
            .insert(s.modifierGroups)
            .values({ itemId: item.id, kind: "addon", name: "Add extras", minSelect: 0, maxSelect: null, sortOrder: 1 })
            .returning();
          await tx.insert(s.modifiers).values(
            it.addons.map((a, ai) => ({
              groupId: group.id,
              label: a.label,
              price: a.price ?? 0,
              variantPrices: a.variantPrices
                ? Object.fromEntries(a.variantPrices.map((vp) => [vp.label, vp.price]))
                : null,
              sortOrder: ai,
            })),
          );
        }
      }
    }

    // Order numbers start at LG-1001.
    await tx.execute(
      sql`SELECT setval('orders_number_seq', GREATEST(1000, (SELECT COALESCE(MAX(number), 0) FROM orders)))`,
    );

    console.log(`Seeded ${menu.length} categories and ${itemCount} items.`);
  });

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

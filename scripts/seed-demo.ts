/**
 * Fills the LOCAL database with a month of realistic sample orders, so the
 * dashboard, sales reports, order history and kitchen screen have something to show.
 *
 * - About 30 days of orders: busier evenings and weekends, dine-in / takeaway / delivery,
 *   cash / card / JazzCash / Easypaisa, a few rejected and cancelled ones with reasons.
 * - Today: a handful of live orders waiting in the kitchen (new, cooking, ready).
 * - Adds tables 3–10 if they don't exist (tables 1–2 are kept as they are).
 *
 * Orders can never be deleted (database rule), so this data stays. That is why it
 * refuses to run against anything except a database on this computer.
 * Demo orders are marked with an idempotency key starting with "demo-".
 *
 * Usage: npm run db:demo            (once)
 *        npm run db:demo -- --again (add another month on top)
 *        npm run db:demo -- --live  (just 6 fresh orders for the kitchen screen, any time)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { randomInt, randomUUID } from "node:crypto";
import { asc, like, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../lib/db/schema";

const url = process.env.DATABASE_URL ?? "";
/** A unix socket or localhost. Anything else (Neon, Vercel…) is refused. */
function isLocal(u: string) {
  try {
    const parsed = new URL(u);
    const host = parsed.searchParams.get("host") ?? parsed.hostname;
    return host === "" || host.startsWith("/") || ["localhost", "127.0.0.1", "[::1]"].includes(host);
  } catch {
    return false;
  }
}
if (process.env.NODE_ENV === "production" || !isLocal(url)) {
  console.error("Refusing: demo data only goes into a database on this computer (DATABASE_URL in .env.local).");
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
const db = drizzle(pool, { schema: s });

/* ───────────── helpers ───────────── */

const rnd = Math.random;
const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const weighted = <T>(opts: [T, number][]) => {
  let r = rnd() * opts.reduce((n, [, w]) => n + w, 0);
  for (const [v, w] of opts) if ((r -= w) <= 0) return v;
  return opts[0][0];
};
const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
const PK = 5 * 60 * 60_000;
/** Midnight in Pakistan, `daysAgo` days back. */
const pkMidnight = (daysAgo: number) => {
  const pkNow = new Date(Date.now() + PK);
  return new Date(Date.UTC(pkNow.getUTCFullYear(), pkNow.getUTCMonth(), pkNow.getUTCDate() - daysAgo) - PK);
};

const NAMES = ["Ali Khan", "Ahmed Raza", "Sara Malik", "Hamza Iqbal", "Ayesha Noor", "Bilal Ahmed", "Zainab Shah", "Usman Tariq", "Fatima Zahra", "Hassan Ali", "Maryam Javed", "Umar Farooq", "Hira Aslam", "Saad Qureshi", "Noor Fatima", "Talha Mehmood", "Iqra Saleem", "Danish Abbasi"];
const STREETS = ["Main Bazaar", "G.T. Road", "Mohallah Qazi", "Khalabat Township", "Hattar Road", "College Road", "Shah Maqsood", "Railway Road", "Sector 2, Khalabat"];
const NOTES = ["Extra spicy please", "No onions", "Ring the bell twice", "Less mayo", "Make it quick please", "Call when outside"];
const CANCEL = ["Customer changed their mind", "Customer not reachable", "Duplicate order", "Item ran out"];
const REJECT = ["Item finished", "Kitchen too busy", "Outside delivery area"];
const QR = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const qrCode = () => Array.from({ length: 6 }, () => QR[randomInt(QR.length)]).join("");

async function main() {
  const again = process.argv.includes("--again");
  const liveOnly = process.argv.includes("--live");
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.orders).where(like(s.orders.idempotencyKey, "demo-%"));
  if (n > 0 && !again && !liveOnly) {
    console.log(`Demo data is already there (${n} demo orders). Run with -- --again to add another month.`);
    return pool.end();
  }

  // Menu with a default price per dish (the "Medium" size when there is one).
  const [items, variants, zones] = await Promise.all([
    db.select().from(s.menuItems).orderBy(asc(s.menuItems.id)),
    db.select().from(s.itemVariants).orderBy(asc(s.itemVariants.sortOrder)),
    db.select().from(s.deliveryZones),
  ]);
  if (!items.length) throw new Error("No menu. Run `npm run db:seed` first.");
  const menu = items.map((it) => {
    const vs = variants.filter((v) => v.itemId === it.id);
    const v = vs.find((x) => x.label === "Medium") ?? vs[0];
    return { it, price: v?.price ?? it.basePrice ?? 350, variant: v?.label ?? null, weight: it.isPopular ? 4 : 1 };
  });
  const dish = () => weighted(menu.map((m) => [m, m.weight] as [typeof m, number]));

  // Tables 3–10 so dine-in orders spread over the hall.
  const existing = new Set((await db.select({ n: s.diningTables.number }).from(s.diningTables)).map((t) => t.n));
  const newTables = [3, 4, 5, 6, 7, 8, 9, 10]
    .filter((no) => !existing.has(no))
    .map((no) => ({ number: no, area: no <= 6 ? "Hall" : "Family", seats: no % 3 === 0 ? 6 : 4, qrCode: qrCode() }));
  if (newTables.length && !liveOnly) await db.insert(s.diningTables).values(newTables);
  const tables = await db.select({ id: s.diningTables.id, number: s.diningTables.number }).from(s.diningTables);

  type OrderRow = typeof s.orders.$inferInsert;
  type ItemRow = typeof s.orderItems.$inferInsert;
  type EventRow = typeof s.orderEvents.$inferInsert;
  const orders: OrderRow[] = [];
  const lines: ItemRow[] = [];
  const events: EventRow[] = [];
  const now = new Date();

  for (let d = liveOnly ? 0 : 29; d >= 0; d--) {
    const midnight = pkMidnight(d);
    const dow = new Date(midnight.getTime() + PK).getUTCDay(); // 0 Sun … 6 Sat
    const weekend = dow === 5 || dow === 6 || dow === 0;
    const count = liveOnly ? 6 : d === 0 ? 22 : 16 + randomInt(20) + (weekend ? 14 : 0);

    for (let k = 0; k < count; k++) {
      const hour = weighted<number>([[12, 3], [13, 4], [14, 4], [15, 3], [16, 3], [17, 4], [18, 6], [19, 10], [20, 12], [21, 12], [22, 9], [23, 6], [24, 3]]);
      let at = addMin(midnight, hour * 60 + randomInt(60));
      if (at > now) at = addMin(now, -randomInt(15, 600));
      if (liveOnly) at = addMin(now, -randomInt(1, 45));

      const type = weighted<"dine_in" | "takeaway" | "delivery">([["dine_in", 45], ["takeaway", 33], ["delivery", 22]]);
      let payment = weighted<"cash" | "card" | "jazzcash" | "easypaisa">([["cash", 60], ["card", 10], ["jazzcash", 17], ["easypaisa", 13]]);
      if (type === "delivery" && payment === "card") payment = "cash";

      const ageMin = (now.getTime() - at.getTime()) / 60_000;
      const done = type === "dine_in" ? "served" : type === "takeaway" ? "picked_up" : "completed";
      let status: OrderRow["status"] = done;
      let reason: string | null = null;
      if (ageMin < 50) status = ageMin < 6 ? "placed" : ageMin < 22 ? "preparing" : "ready"; // today's live orders
      else if (rnd() < 0.025) [status, reason] = ["rejected", pick(REJECT)];
      else if (rnd() < 0.02) [status, reason] = ["cancelled", pick(CANCEL)];

      const zone = type === "delivery" && zones.length ? pick(zones) : null;
      const table = type === "dine_in" ? pick(tables) : null;
      const name = type === "dine_in" ? `Table ${table!.number}` : pick(NAMES);
      const id = randomUUID();

      let subtotal = 0;
      const nLines = weighted<number>([[1, 30], [2, 35], [3, 22], [4, 13]]);
      const used = new Set<number>();
      for (let l = 0; l < nLines; l++) {
        const m = dish();
        if (used.has(m.it.id)) continue;
        used.add(m.it.id);
        const qty = rnd() < 0.75 ? 1 : 2 + randomInt(2);
        subtotal += m.price * qty;
        lines.push({
          orderId: id,
          itemId: m.it.id,
          stationId: m.it.stationId,
          name: m.it.name,
          variantLabel: m.variant,
          unitPrice: m.price,
          quantity: qty,
          lineTotal: m.price * qty,
          note: rnd() < 0.06 ? pick(NOTES) : null,
          status: status === "placed" || status === "rejected" ? "queued" : status === "preparing" ? (rnd() < 0.5 ? "cooking" : "ready") : status === done ? (type === "dine_in" ? "served" : "ready") : "ready",
        });
      }
      const deliveryFee = zone?.fee ?? 0;
      const paid = status === done && (payment === "cash" || payment === "card" || rnd() < 0.97);

      orders.push({
        id,
        type,
        status,
        customerName: name,
        customerPhone: type === "dine_in" ? null : `03${randomInt(0, 5)}${String(randomInt(1e7, 1e8 - 1)).slice(0, 8)}`,
        address: zone ? `House ${randomInt(1, 400)}, ${pick(STREETS)}, ${zone.name}` : null,
        deliveryZoneId: zone?.id ?? null,
        tableId: table?.id ?? null,
        notes: type !== "dine_in" && rnd() < 0.12 ? pick(NOTES) : null,
        subtotal,
        deliveryFee,
        tax: 0,
        total: subtotal + deliveryFee,
        paymentMethod: payment,
        paymentStatus: paid ? "paid" : status !== "cancelled" && status !== "rejected" && (payment === "jazzcash" || payment === "easypaisa") ? "pending" : "unpaid",
        etaMinutes: 15 + randomInt(15) + (type === "delivery" ? 20 : 0),
        idempotencyKey: `demo-${id}`,
        createdAt: at,
        updatedAt: at,
      });

      // Timeline, the same steps the real screens write.
      const ev = (st: EventRow["status"], min: number, actor: string, note: string | null = null) => {
        const when = addMin(at, min);
        if (when <= now) events.push({ orderId: id, status: st, actor, note, createdAt: when });
      };
      ev("placed", 0, type === "dine_in" ? `table ${table!.number} · guest` : "customer");
      if (status === "rejected") ev("rejected", 2, "chef:Test Chef", reason);
      else if (status !== "placed") {
        ev("accepted", 1 + randomInt(3), "chef:Test Chef");
        if (status !== "preparing") {
          const ready = 10 + randomInt(20);
          ev("ready", ready, "chef:Test Chef");
          if (status === "cancelled") ev("cancelled", ready + 5, "manager:Test Manager", reason);
          else if (status === done) {
            if (type === "delivery") ev("out_for_delivery", ready + 3, "waiter:Test Waiter");
            ev(done, ready + (type === "delivery" ? 25 + randomInt(15) : 5 + randomInt(10)), "waiter:Test Waiter");
            if (paid && (payment === "jazzcash" || payment === "easypaisa")) ev(done, ready + 30, "manager:Test Manager", `Paid · ${payment} · ref ${randomInt(1e9, 9e9)}`);
          }
        }
      }
    }
  }

  // Oldest first, so order numbers (LG-…) go up with time.
  const byTime = orders.sort((a, b) => a.createdAt!.getTime() - b.createdAt!.getTime());
  await db.transaction(async (tx) => {
    for (let i = 0; i < byTime.length; i += 300) await tx.insert(s.orders).values(byTime.slice(i, i + 300));
    for (let i = 0; i < lines.length; i += 500) await tx.insert(s.orderItems).values(lines.slice(i, i + 500));
    for (let i = 0; i < events.length; i += 500) await tx.insert(s.orderEvents).values(events.slice(i, i + 500));
  });

  const revenue = orders.filter((o) => o.status !== "rejected" && o.status !== "cancelled").reduce((n, o) => n + o.total, 0);
  const live = orders.filter((o) => ["placed", "preparing", "ready"].includes(o.status!)).length;
  console.log(`✓ Added ${orders.length} demo orders${liveOnly ? "" : " over 30 days"} (${lines.length} items), Rs ${revenue.toLocaleString("en-PK")} revenue.`);
  console.log(`  ${live} orders are live in the kitchen right now.${liveOnly ? "" : ` ${newTables.length} tables added.`}`);
  await pool.end();
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});

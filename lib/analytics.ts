import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { BREW_CATEGORIES } from "@/lib/brand";

/**
 * Sales analytics. All dates are Pakistan time (Asia/Karachi, UTC+5, no DST).
 * Revenue only counts orders that weren't rejected or cancelled.
 */
const TZ = "Asia/Karachi";
const COUNTED = sql`o.status NOT IN ('rejected', 'cancelled')`;

/* ───────────── Ranges ───────────── */

export type RangeKey = "today" | "yesterday" | "7d" | "30d" | "month" | "custom";
export type Range = { key: RangeKey; label: string; from: Date; to: Date; fromDay: string; toDay: string; bucket: "hour" | "day" };

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export const karachiDay = (d: Date) => dayFmt.format(d); // YYYY-MM-DD
const startOfDay = (day: string) => new Date(`${day}T00:00:00+05:00`);
const addDays = (day: string, n: number) => karachiDay(new Date(startOfDay(day).getTime() + n * 86_400_000 + 3_600_000));
const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(startOfDay(s).getTime());

export function resolveRange(key: string | undefined, fromQ?: string, toQ?: string, now = new Date()): Range {
  const today = karachiDay(now);
  const make = (k: RangeKey, label: string, fromDay: string, toDay: string): Range => ({
    key: k,
    label,
    fromDay,
    toDay,
    from: startOfDay(fromDay),
    to: startOfDay(addDays(toDay, 1)),
    bucket: fromDay === toDay ? "hour" : "day",
  });
  switch (key) {
    case "yesterday":
      return make("yesterday", "Yesterday", addDays(today, -1), addDays(today, -1));
    case "7d":
      return make("7d", "Last 7 days", addDays(today, -6), today);
    case "30d":
      return make("30d", "Last 30 days", addDays(today, -29), today);
    case "month":
      return make("month", "This month", `${today.slice(0, 8)}01`, today);
    case "custom":
      if (isDay(fromQ) && isDay(toQ) && fromQ <= toQ) {
        // Cap custom ranges at one year.
        const from = fromQ < addDays(toQ, -366) ? addDays(toQ, -366) : fromQ;
        return make("custom", `${from} → ${toQ}`, from, toQ);
      }
      return make("today", "Today", today, today);
    default:
      return make("today", "Today", today, today);
  }
}

/** The same-length period just before `r`, for "vs previous" deltas. */
export function previousRange(r: Range): Range {
  const days = Math.round((r.to.getTime() - r.from.getTime()) / 86_400_000);
  const toDay = addDays(r.fromDay, -1);
  const fromDay = addDays(r.fromDay, -days);
  return { ...r, fromDay, toDay, from: startOfDay(fromDay), to: r.from, label: "previous period" };
}

/* ───────────── Queries ───────────── */

const n = (v: unknown) => Number(v ?? 0);

export type Summary = {
  revenue: number;
  orders: number;
  avgOrder: number;
  itemsSold: number;
  cancelled: number;
  avgPrepMinutes: number | null;
  lateOrders: number;
};

export async function getSummary(r: Range): Promise<Summary> {
  const [row] = (
    await db.execute(sql`
      SELECT
        COALESCE(SUM(o.total) FILTER (WHERE ${COUNTED}), 0) AS revenue,
        COUNT(*) FILTER (WHERE ${COUNTED}) AS orders,
        COUNT(*) FILTER (WHERE NOT ${COUNTED}) AS cancelled
      FROM orders o
      WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to}
    `)
  ).rows as Record<string, unknown>[];

  const [items] = (
    await db.execute(sql`
      SELECT COALESCE(SUM(i.quantity), 0) AS qty
      FROM order_items i JOIN orders o ON o.id = i.order_id
      WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to} AND ${COUNTED}
    `)
  ).rows as Record<string, unknown>[];

  // Prep time = first "placed" event → first "ready" event, per order.
  const [prep] = (
    await db.execute(sql`
      WITH t AS (
        SELECT o.id, o.created_at, o.eta_minutes,
          MIN(e.created_at) FILTER (WHERE e.status = 'ready') AS ready_at
        FROM orders o JOIN order_events e ON e.order_id = o.id
        WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to} AND ${COUNTED}
        GROUP BY o.id
      )
      SELECT
        AVG(EXTRACT(EPOCH FROM (ready_at - created_at)) / 60) FILTER (WHERE ready_at IS NOT NULL) AS avg_prep,
        COUNT(*) FILTER (WHERE ready_at IS NOT NULL AND ready_at > created_at + make_interval(mins => COALESCE(eta_minutes, 20))) AS late
      FROM t
    `)
  ).rows as Record<string, unknown>[];

  const revenue = n(row?.revenue);
  const orders = n(row?.orders);
  return {
    revenue,
    orders,
    avgOrder: orders ? Math.round(revenue / orders) : 0,
    itemsSold: n(items?.qty),
    cancelled: n(row?.cancelled),
    avgPrepMinutes: prep?.avg_prep == null ? null : Math.round(n(prep.avg_prep)),
    lateOrders: n(prep?.late),
  };
}

export type Point = { key: string; label: string; revenue: number; orders: number };

/** Revenue per hour (single day) or per day, with empty buckets filled in. */
export async function getRevenueSeries(r: Range): Promise<Point[]> {
  if (r.bucket === "hour") {
    const rows = (
      await db.execute(sql`
        SELECT EXTRACT(HOUR FROM o.created_at AT TIME ZONE ${TZ})::int AS h, SUM(o.total) AS revenue, COUNT(*) AS orders
        FROM orders o
        WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to} AND ${COUNTED}
        GROUP BY 1
      `)
    ).rows as { h: number; revenue: string; orders: string }[];
    return Array.from({ length: 24 }, (_, h) => {
      const hit = rows.find((x) => Number(x.h) === h);
      const label = `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;
      return { key: String(h), label, revenue: n(hit?.revenue), orders: n(hit?.orders) };
    });
  }
  const rows = (
    await db.execute(sql`
      SELECT to_char(o.created_at AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS d, SUM(o.total) AS revenue, COUNT(*) AS orders
      FROM orders o
      WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to} AND ${COUNTED}
      GROUP BY 1
    `)
  ).rows as { d: string; revenue: string; orders: string }[];
  const out: Point[] = [];
  for (let day = r.fromDay; day <= r.toDay; day = addDays(day, 1)) {
    const hit = rows.find((x) => x.d === day);
    const label = new Date(`${day}T12:00:00+05:00`).toLocaleDateString("en-PK", { day: "numeric", month: "short", timeZone: TZ });
    out.push({ key: day, label, revenue: n(hit?.revenue), orders: n(hit?.orders) });
    if (out.length > 400) break;
  }
  return out;
}

export type Slice = { key: string; label: string; revenue: number; orders: number; qty?: number };

export async function getByOrderType(r: Range): Promise<Slice[]> {
  const rows = (
    await db.execute(sql`
      SELECT o.type AS k, SUM(o.total) AS revenue, COUNT(*) AS orders
      FROM orders o
      WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to} AND ${COUNTED}
      GROUP BY 1
    `)
  ).rows as { k: string; revenue: string; orders: string }[];
  const labels: Record<string, string> = { dine_in: "Dine-in (QR)", takeaway: "Takeaway", delivery: "Delivery" };
  return Object.keys(labels)
    .map((k) => {
      const hit = rows.find((x) => x.k === k);
      return { key: k, label: labels[k], revenue: n(hit?.revenue), orders: n(hit?.orders) };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

export async function getByPayment(r: Range): Promise<Slice[]> {
  const rows = (
    await db.execute(sql`
      SELECT o.payment_method AS k, SUM(o.total) AS revenue, COUNT(*) AS orders
      FROM orders o
      WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to} AND ${COUNTED}
      GROUP BY 1
    `)
  ).rows as { k: string; revenue: string; orders: string }[];
  const labels: Record<string, string> = { cash: "Cash", card: "Card", jazzcash: "JazzCash", easypaisa: "Easypaisa" };
  return Object.keys(labels)
    .map((k) => {
      const hit = rows.find((x) => x.k === k);
      return { key: k, label: labels[k], revenue: n(hit?.revenue), orders: n(hit?.orders) };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

/** Item-level revenue by category, plus the Grill / Brew split. */
export async function getByCategory(r: Range): Promise<{ categories: Slice[]; brands: Slice[] }> {
  const rows = (
    await db.execute(sql`
      SELECT COALESCE(c.slug, 'other') AS slug, COALESCE(c.name, 'Other') AS name,
        SUM(i.line_total) AS revenue, SUM(i.quantity) AS qty, COUNT(DISTINCT o.id) AS orders
      FROM order_items i
      JOIN orders o ON o.id = i.order_id
      LEFT JOIN menu_items m ON m.id = i.item_id
      LEFT JOIN menu_categories c ON c.id = m.category_id
      WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to} AND ${COUNTED}
      GROUP BY 1, 2
      ORDER BY 3 DESC
    `)
  ).rows as { slug: string; name: string; revenue: string; qty: string; orders: string }[];

  const categories = rows.map((x) => ({ key: x.slug, label: x.name, revenue: n(x.revenue), orders: n(x.orders), qty: n(x.qty) }));
  const brew = categories.filter((c) => BREW_CATEGORIES.includes(c.key));
  const grill = categories.filter((c) => !BREW_CATEGORIES.includes(c.key));
  const sum = (xs: Slice[], f: "revenue" | "qty") => xs.reduce((s, x) => s + (x[f] ?? 0), 0);
  return {
    categories,
    brands: [
      { key: "grill", label: "Love n' Grill", revenue: sum(grill, "revenue"), orders: 0, qty: sum(grill, "qty") },
      { key: "brew", label: "Love n' Brew", revenue: sum(brew, "revenue"), orders: 0, qty: sum(brew, "qty") },
    ],
  };
}

export async function getTopItems(r: Range, limit = 10): Promise<Slice[]> {
  const rows = (
    await db.execute(sql`
      SELECT i.name AS name, SUM(i.quantity) AS qty, SUM(i.line_total) AS revenue, COUNT(DISTINCT o.id) AS orders
      FROM order_items i JOIN orders o ON o.id = i.order_id
      WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to} AND ${COUNTED}
      GROUP BY 1
      ORDER BY 3 DESC, 2 DESC
      LIMIT ${limit}
    `)
  ).rows as { name: string; qty: string; revenue: string; orders: string }[];
  return rows.map((x) => ({ key: x.name, label: x.name, revenue: n(x.revenue), orders: n(x.orders), qty: n(x.qty) }));
}

/** What's happening right now (for the dashboard). */
export async function getLiveNow() {
  const [row] = (
    await db.execute(sql`
      SELECT
        (SELECT COUNT(*) FROM dining_sessions WHERE status = 'open') AS tables_open,
        (SELECT COUNT(*) FROM dining_tables WHERE is_active) AS tables_total,
        (SELECT COUNT(*) FROM orders WHERE status = 'placed') AS waiting,
        (SELECT COUNT(*) FROM orders WHERE status IN ('accepted', 'preparing')) AS cooking,
        (SELECT COUNT(*) FROM orders WHERE status IN ('ready', 'out_for_delivery')) AS ready,
        (SELECT COUNT(*) FROM service_requests WHERE status = 'open') AS requests,
        (SELECT COUNT(*) FROM menu_items WHERE NOT is_available) AS sold_out
    `)
  ).rows as Record<string, unknown>[];
  return {
    tablesOpen: n(row?.tables_open),
    tablesTotal: n(row?.tables_total),
    waiting: n(row?.waiting),
    cooking: n(row?.cooking),
    ready: n(row?.ready),
    requests: n(row?.requests),
    soldOut: n(row?.sold_out),
  };
}

/** Latest orders for the dashboard feed. */
export async function getRecentOrders(limit = 8) {
  const rows = (
    await db.execute(sql`
      SELECT o.id, o.number, o.type, o.status, o.total, o.customer_name, o.created_at, t.number AS table_no
      FROM orders o LEFT JOIN dining_tables t ON t.id = o.table_id
      ORDER BY o.created_at DESC
      LIMIT ${limit}
    `)
  ).rows as { id: string; number: number; type: string; status: string; total: number; customer_name: string; created_at: string | Date; table_no: number | null }[];
  return rows.map((x) => ({
    id: x.id,
    code: `LG-${x.number}`,
    type: x.type,
    status: x.status,
    total: n(x.total),
    who: x.type === "dine_in" ? `Table ${x.table_no ?? "?"}` : x.customer_name,
    createdAt: new Date(x.created_at).toISOString(),
  }));
}

/** Every counted order in the range, for CSV export. */
export async function getOrdersForExport(r: Range) {
  return (
    await db.execute(sql`
      SELECT 'LG-' || o.number AS order_no,
        to_char(o.created_at AT TIME ZONE ${TZ}, 'YYYY-MM-DD HH24:MI') AS placed_at,
        o.type, o.status, o.payment_method, o.payment_status,
        o.subtotal, o.delivery_fee, o.tax, o.total,
        COALESCE('Table ' || t.number, o.customer_name) AS customer
      FROM orders o LEFT JOIN dining_tables t ON t.id = o.table_id
      WHERE o.created_at >= ${r.from} AND o.created_at < ${r.to}
      ORDER BY o.created_at
    `)
  ).rows as Record<string, string | number | null>[];
}

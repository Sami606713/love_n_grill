import "server-only";
import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import type { Range } from "@/lib/analytics";

/** Shapes for the order history screen (shared with the browser). */
export type OrderRow = {
  id: string;
  code: string;
  createdAt: string;
  type: "dine_in" | "takeaway" | "delivery";
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
  who: string;
  phone: string | null;
  items: number;
};

export type OrderDetail = OrderRow & {
  address: string | null;
  zone: string | null;
  notes: string | null;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  etaMinutes: number | null;
  lines: { id: number; name: string; quantity: number; details: string; note: string | null; unitPrice: number; lineTotal: number; status: string }[];
  timeline: { status: string; actor: string; note: string | null; at: string }[];
};

/** Orders placed in the range, newest first (capped for safety). */
export async function listOrders(r: Range, limit = 2000): Promise<OrderRow[]> {
  const rows = await db
    .select({
      id: schema.orders.id,
      number: schema.orders.number,
      createdAt: schema.orders.createdAt,
      type: schema.orders.type,
      status: schema.orders.status,
      paymentMethod: schema.orders.paymentMethod,
      paymentStatus: schema.orders.paymentStatus,
      total: schema.orders.total,
      customerName: schema.orders.customerName,
      customerPhone: schema.orders.customerPhone,
      table: schema.diningTables.number,
    })
    .from(schema.orders)
    .leftJoin(schema.diningTables, eq(schema.diningTables.id, schema.orders.tableId))
    .where(and(gte(schema.orders.createdAt, r.from), lt(schema.orders.createdAt, r.to)))
    .orderBy(desc(schema.orders.createdAt))
    .limit(limit);

  const counts = rows.length
    ? await db
        .select({ orderId: schema.orderItems.orderId, qty: schema.orderItems.quantity })
        .from(schema.orderItems)
        .innerJoin(schema.orders, eq(schema.orders.id, schema.orderItems.orderId))
        .where(and(gte(schema.orders.createdAt, r.from), lt(schema.orders.createdAt, r.to)))
    : [];
  const qtyBy = new Map<string, number>();
  for (const c of counts) qtyBy.set(c.orderId, (qtyBy.get(c.orderId) ?? 0) + c.qty);

  return rows.map((o) => ({
    id: o.id,
    code: `LG-${o.number}`,
    createdAt: o.createdAt.toISOString(),
    type: o.type,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    total: o.total,
    who: o.type === "dine_in" ? `Table ${o.table ?? "?"}` : o.customerName,
    phone: o.customerPhone,
    items: qtyBy.get(o.id) ?? 0,
  }));
}

export async function getOrderDetail(id: string): Promise<OrderDetail | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [o] = await db
    .select({
      order: schema.orders,
      table: schema.diningTables.number,
      zone: schema.deliveryZones.name,
    })
    .from(schema.orders)
    .leftJoin(schema.diningTables, eq(schema.diningTables.id, schema.orders.tableId))
    .leftJoin(schema.deliveryZones, eq(schema.deliveryZones.id, schema.orders.deliveryZoneId))
    .where(eq(schema.orders.id, id));
  if (!o) return null;

  const [lines, events] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, id)).orderBy(asc(schema.orderItems.id)),
    db.select().from(schema.orderEvents).where(eq(schema.orderEvents.orderId, id)).orderBy(asc(schema.orderEvents.createdAt)),
  ]);
  const ord = o.order;

  return {
    id: ord.id,
    code: `LG-${ord.number}`,
    createdAt: ord.createdAt.toISOString(),
    type: ord.type,
    status: ord.status,
    paymentMethod: ord.paymentMethod,
    paymentStatus: ord.paymentStatus,
    total: ord.total,
    who: ord.type === "dine_in" ? `Table ${o.table ?? "?"}` : ord.customerName,
    phone: ord.customerPhone,
    items: lines.reduce((n, l) => n + l.quantity, 0),
    address: ord.address,
    zone: o.zone,
    notes: ord.notes,
    subtotal: ord.subtotal,
    deliveryFee: ord.deliveryFee,
    tax: ord.tax,
    etaMinutes: ord.etaMinutes,
    lines: lines.map((l) => ({
      id: l.id,
      name: l.name,
      quantity: l.quantity,
      details: [l.variantLabel, ...l.modifiers.map((m) => m.label)].filter(Boolean).join(" · "),
      note: l.note,
      unitPrice: l.unitPrice,
      lineTotal: l.lineTotal,
      status: l.status,
    })),
    timeline: events.map((e) => ({ status: e.status, actor: e.actor, note: e.note, at: e.createdAt.toISOString() })),
  };
}

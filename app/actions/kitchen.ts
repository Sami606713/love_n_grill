"use server";

import { and, asc, eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { assertPermission, type StaffUser } from "@/lib/auth";
import type { PaymentMethod } from "@/lib/payment-methods";
import { ROLE_PERMISSIONS, can, type Permission } from "@/lib/permissions";
import { db, schema } from "@/lib/db";
import { getMenu } from "@/lib/menu";
import { publish } from "@/lib/realtime";
import type { ItemStatus, OrderStatus } from "@/lib/table-types";
import { tableTopic } from "@/lib/tables";

const BOARD_STATUSES: OrderStatus[] = ["placed", "accepted", "preparing", "ready", "out_for_delivery"];

export type KitchenOrder = {
  id: string;
  code: string;
  type: "dine_in" | "takeaway" | "delivery";
  status: OrderStatus;
  label: string;
  notes: string | null;
  createdAt: string;
  etaMinutes: number | null;
  items: { id: number; name: string; quantity: number; details: string; note: string | null; status: ItemStatus; station: string | null }[];
};

export type KitchenBoard = {
  me: { name: string; role: string; permissions: Permission[] };
  orders: KitchenOrder[];
  requests: { id: number; tableId: number; table: number; kind: string; createdAt: string }[];
  /** Tables waiting to pay a waiter (cash / card). */
  payments: { id: string; table: number; method: PaymentMethod; amount: number; createdAt: string }[];
  /** Tables with an open visit, so a waiter can free them when the group leaves. */
  openTables: { tableId: number; table: number; since: string }[];
  soldOut: { id: number; name: string }[];
  menu: { id: number; name: string }[];
  stations: { slug: string; name: string }[];
};

export async function getKitchenBoard(): Promise<KitchenBoard> {
  const me = await assertPermission("kitchen.view");

  const [orders, requests, stations, menu, payments, openTables] = await Promise.all([
    db
      .select({
        id: schema.orders.id,
        number: schema.orders.number,
        type: schema.orders.type,
        status: schema.orders.status,
        customerName: schema.orders.customerName,
        notes: schema.orders.notes,
        createdAt: schema.orders.createdAt,
        etaMinutes: schema.orders.etaMinutes,
        table: schema.diningTables.number,
      })
      .from(schema.orders)
      .leftJoin(schema.diningTables, eq(schema.diningTables.id, schema.orders.tableId))
      .where(inArray(schema.orders.status, BOARD_STATUSES))
      .orderBy(asc(schema.orders.createdAt)),
    db
      .select({
        id: schema.serviceRequests.id,
        tableId: schema.serviceRequests.tableId,
        table: schema.diningTables.number,
        kind: schema.serviceRequests.kind,
        createdAt: schema.serviceRequests.createdAt,
      })
      .from(schema.serviceRequests)
      .innerJoin(schema.diningTables, eq(schema.diningTables.id, schema.serviceRequests.tableId))
      .where(eq(schema.serviceRequests.status, "open"))
      .orderBy(asc(schema.serviceRequests.createdAt)),
    db.select({ id: schema.stations.id, slug: schema.stations.slug, name: schema.stations.name }).from(schema.stations).orderBy(asc(schema.stations.id)),
    getMenu(),
    can(me.role, "payments.confirm")
      ? db
          .select({ id: schema.payments.id, table: schema.diningTables.number, method: schema.payments.method, amount: schema.payments.amount, createdAt: schema.payments.createdAt })
          .from(schema.payments)
          .innerJoin(schema.diningTables, eq(schema.diningTables.id, schema.payments.tableId))
          .where(and(eq(schema.payments.status, "pending"), eq(schema.payments.provider, "counter")))
          .orderBy(asc(schema.payments.createdAt))
      : [],
    can(me.role, "tables.close")
      ? db
          .select({ tableId: schema.diningSessions.tableId, table: schema.diningTables.number, since: schema.diningSessions.openedAt })
          .from(schema.diningSessions)
          .innerJoin(schema.diningTables, eq(schema.diningTables.id, schema.diningSessions.tableId))
          .where(eq(schema.diningSessions.status, "open"))
          .orderBy(asc(schema.diningTables.number))
      : [],
  ]);

  const items = orders.length
    ? await db
        .select()
        .from(schema.orderItems)
        .where(inArray(schema.orderItems.orderId, orders.map((o) => o.id)))
        .orderBy(asc(schema.orderItems.id))
    : [];
  const stationSlug = new Map(stations.map((s) => [s.id, s.slug]));
  const all = menu.flatMap((c) => c.items);

  return {
    me: { name: me.name, role: me.role, permissions: ROLE_PERMISSIONS[me.role] },
    orders: orders.map((o) => ({
      id: o.id,
      code: `LG-${o.number}`,
      type: o.type,
      status: o.status,
      label: o.type === "dine_in" ? `Table ${o.table ?? "?"}` : o.type === "takeaway" ? `Takeaway · ${o.customerName}` : `Delivery · ${o.customerName}`,
      notes: o.notes,
      createdAt: o.createdAt.toISOString(),
      etaMinutes: o.etaMinutes,
      items: items
        .filter((i) => i.orderId === o.id)
        .map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          details: [i.variantLabel, ...i.modifiers.map((m) => m.label)].filter(Boolean).join(" · "),
          note: i.note,
          status: i.status,
          station: i.stationId ? (stationSlug.get(i.stationId) ?? null) : null,
        })),
    })),
    requests: requests.map((r) => ({ id: r.id, tableId: r.tableId, table: r.table, kind: r.kind, createdAt: r.createdAt.toISOString() })),
    payments: payments.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    openTables: openTables.map((t) => ({ ...t, since: t.since.toISOString() })),
    soldOut: all.filter((i) => !i.isAvailable).map((i) => ({ id: i.id, name: i.name })),
    menu: all.map((i) => ({ id: i.id, name: i.name })),
    stations: stations.map((s) => ({ slug: s.slug, name: s.name })),
  };
}

/* ───────────── Order status ───────────── */

async function loadOrder(id: string) {
  if (!z.uuid().safeParse(id).success) throw new Error("Unknown order");
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  if (!o) throw new Error("Unknown order");
  return o;
}

async function setOrderStatus(order: { id: string; tableId: number | null }, status: OrderStatus, me: StaffUser, note?: string) {
  await db.transaction(async (tx) => {
    await tx.update(schema.orders).set({ status, updatedAt: new Date() }).where(eq(schema.orders.id, order.id));
    await tx.insert(schema.orderEvents).values({ orderId: order.id, status, actor: `${me.role}:${me.name}`, note });
  });
}

async function announce(order: { id: string; tableId: number | null }) {
  await publish(["kitchen", `order:${order.id}`, ...(order.tableId ? [tableTopic(order.tableId)] : [])]);
}

export async function acceptOrder(id: string) {
  const me = await assertPermission("orders.accept");
  const o = await loadOrder(id);
  if (o.status !== "placed") return;
  await setOrderStatus(o, "accepted", me);
  await announce(o);
}

export async function rejectOrder(id: string, reason: string) {
  const me = await assertPermission("orders.accept");
  const o = await loadOrder(id);
  if (!["placed", "accepted"].includes(o.status)) return { error: "Only new orders can be rejected." };
  const why = reason.trim().slice(0, 200);
  if (why.length < 3) return { error: "Please give a reason." };
  await setOrderStatus(o, "rejected", me, why);
  await announce(o);
  return {};
}

/** Move one item along queued → cooking → ready, then roll the order status up. */
export async function setItemStatus(itemId: number, status: ItemStatus) {
  const me = await assertPermission("orders.cook");
  const [item] = await db.select().from(schema.orderItems).where(eq(schema.orderItems.id, itemId));
  if (!item) return;
  const o = await loadOrder(item.orderId);
  if (!["accepted", "preparing", "ready"].includes(o.status)) return;

  await db.update(schema.orderItems).set({ status }).where(eq(schema.orderItems.id, itemId));
  await rollUp(o, me);
  await announce(o);
}

/** Mark every item of an order ready in one tap. */
export async function markAllReady(id: string) {
  const me = await assertPermission("orders.cook");
  const o = await loadOrder(id);
  if (!["accepted", "preparing"].includes(o.status)) return;
  await db.update(schema.orderItems).set({ status: "ready" }).where(eq(schema.orderItems.orderId, id));
  await rollUp(o, me);
  await announce(o);
}

async function rollUp(o: { id: string; status: OrderStatus; tableId: number | null }, me: StaffUser) {
  const rows = await db.select({ status: schema.orderItems.status }).from(schema.orderItems).where(eq(schema.orderItems.orderId, o.id));
  const allReady = rows.every((r) => r.status === "ready" || r.status === "served");
  const anyStarted = rows.some((r) => r.status !== "queued");
  const next: OrderStatus = allReady ? "ready" : anyStarted ? "preparing" : "accepted";
  if (next !== o.status) await setOrderStatus(o, next, me);
}

/** Ready → handed over: served (dine-in), picked up (takeaway) or out for delivery. */
export async function handOver(id: string) {
  const me = await assertPermission("orders.handover");
  const o = await loadOrder(id);
  if (o.status === "out_for_delivery") {
    await setOrderStatus(o, "completed", me);
  } else if (o.status === "ready") {
    const next: OrderStatus = o.type === "dine_in" ? "served" : o.type === "takeaway" ? "picked_up" : "out_for_delivery";
    if (o.type === "dine_in") await db.update(schema.orderItems).set({ status: "served" }).where(eq(schema.orderItems.orderId, id));
    await setOrderStatus(o, next, me);
  } else return;
  await announce(o);
}

/* ───────────── Sold out ("86") ───────────── */

export async function setItemAvailability(itemId: number, isAvailable: boolean) {
  await assertPermission("menu.soldout");
  await db.update(schema.menuItems).set({ isAvailable }).where(eq(schema.menuItems.id, itemId));
  updateTag("menu");
  await publish(["kitchen", "menu"]);
}

/* ───────────── Service requests ───────────── */

export async function resolveRequest(id: number) {
  const me = await assertPermission("service.resolve");
  const [r] = await db
    .update(schema.serviceRequests)
    .set({ status: "done", resolvedAt: new Date(), resolvedBy: me.id })
    .where(and(eq(schema.serviceRequests.id, id), eq(schema.serviceRequests.status, "open")))
    .returning({ tableId: schema.serviceRequests.tableId });
  if (r) await publish(["kitchen", tableTopic(r.tableId)]);
}

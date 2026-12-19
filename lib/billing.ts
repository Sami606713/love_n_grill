import "server-only";
import { and, asc, eq, inArray, ne, notInArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { PaymentMethod } from "@/lib/payment-methods";
import { publish } from "@/lib/realtime";
import { tableTopic } from "@/lib/tables";

/** The bill for a table visit: everything ordered and not yet paid. */
export type Bill = {
  lines: { key: string; name: string; details: string; quantity: number; unitPrice: number; lineTotal: number }[];
  orderIds: string[];
  orderCodes: string[];
  subtotal: number;
  tax: number;
  total: number;
  /** Some food hasn't reached the table yet. */
  inKitchen: boolean;
};

const STOPPED = ["rejected", "cancelled"] as const;
const IN_KITCHEN = new Set(["placed", "accepted", "preparing"]);

export async function getSessionBill(sessionId: string): Promise<Bill> {
  const orders = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.sessionId, sessionId), notInArray(schema.orders.status, [...STOPPED]), ne(schema.orders.paymentStatus, "paid")))
    .orderBy(asc(schema.orders.createdAt));

  const items = orders.length
    ? await db.select().from(schema.orderItems).where(inArray(schema.orderItems.orderId, orders.map((o) => o.id))).orderBy(asc(schema.orderItems.id))
    : [];

  return {
    lines: mergeLines(items),
    orderIds: orders.map((o) => o.id),
    orderCodes: orders.map((o) => `LG-${o.number}`),
    subtotal: orders.reduce((n, o) => n + o.subtotal, 0),
    tax: orders.reduce((n, o) => n + o.tax, 0),
    total: orders.reduce((n, o) => n + o.total, 0),
    inKitchen: orders.some((o) => IN_KITCHEN.has(o.status)),
  };
}

/** Same dish, same options, same price → one line (2× Zinger, not two rows). */
function mergeLines(items: (typeof schema.orderItems.$inferSelect)[]): Bill["lines"] {
  const merged = new Map<string, Bill["lines"][number]>();
  for (const i of items) {
    const details = [i.variantLabel, ...i.modifiers.map((m) => m.label)].filter(Boolean).join(" · ");
    const key = `${i.name}|${details}|${i.unitPrice}`;
    const line = merged.get(key) ?? { key, name: i.name, details, quantity: 0, unitPrice: i.unitPrice, lineTotal: 0 };
    line.quantity += i.quantity;
    line.lineTotal += i.lineTotal;
    merged.set(key, line);
  }
  return [...merged.values()];
}

/** Everything a printed receipt for a table payment needs. */
export async function getPaymentReceipt(id: string) {
  const [row] = await db
    .select({ p: schema.payments, table: schema.diningTables.number, area: schema.diningTables.area })
    .from(schema.payments)
    .innerJoin(schema.diningTables, eq(schema.diningTables.id, schema.payments.tableId))
    .where(eq(schema.payments.id, id));
  if (!row) return null;
  const [items, orders] = await Promise.all([
    db.select().from(schema.orderItems).where(inArray(schema.orderItems.orderId, row.p.orderIds)).orderBy(asc(schema.orderItems.id)),
    db.select({ number: schema.orders.number }).from(schema.orders).where(inArray(schema.orders.id, row.p.orderIds)).orderBy(asc(schema.orders.number)),
  ]);
  return { payment: row.p, table: row.table, area: row.area, lines: mergeLines(items), orderCodes: orders.map((o) => `LG-${o.number}`) };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** End a table visit: close it, clear its cart and open requests. The next scan starts fresh. */
export async function endVisit(tx: Tx, sessionId: string) {
  await tx.update(schema.diningSessions).set({ status: "closed", closedAt: new Date() }).where(eq(schema.diningSessions.id, sessionId));
  await tx
    .update(schema.serviceRequests)
    .set({ status: "done", resolvedAt: new Date() })
    .where(and(eq(schema.serviceRequests.sessionId, sessionId), eq(schema.serviceRequests.status, "open")));
  await tx.delete(schema.sessionCartItems).where(eq(schema.sessionCartItems.sessionId, sessionId));
}

/**
 * Mark a pending payment paid: its orders become paid (with a timeline entry each)
 * and the visit ends. Safe to call twice (a second call does nothing).
 * Only call after staff confirmed it or the payment gateway's server did.
 */
export async function settlePayment(paymentId: string, actor: string, ref?: string): Promise<boolean> {
  const done = await db.transaction(async (tx) => {
    const [p] = await tx
      .update(schema.payments)
      .set({ status: "paid", paidAt: new Date(), confirmedBy: actor, providerRef: ref ?? null })
      .where(and(eq(schema.payments.id, paymentId), eq(schema.payments.status, "pending")))
      .returning();
    if (!p) return null;

    const orders = await tx.select({ id: schema.orders.id, status: schema.orders.status }).from(schema.orders).where(inArray(schema.orders.id, p.orderIds));
    await tx
      .update(schema.orders)
      .set({ paymentStatus: "paid", paymentMethod: p.method, updatedAt: new Date() })
      .where(inArray(schema.orders.id, p.orderIds));
    if (orders.length) {
      await tx.insert(schema.orderEvents).values(
        orders.map((o) => ({ orderId: o.id, status: o.status, actor, note: `Paid · ${p.method}${ref ? ` · ref ${ref}` : ""} · receipt R-${p.number}` })),
      );
    }
    await endVisit(tx, p.sessionId);
    return p;
  });
  if (!done) return false;
  await publish(["kitchen", tableTopic(done.tableId), ...done.orderIds.map((id) => `order:${id}`)]);
  return true;
}

/** Start a payment for the visit's current bill. Replaces any payment still in progress. */
export async function createPayment(session: { id: string; tableId: number }, method: PaymentMethod, provider: string) {
  const bill = await getSessionBill(session.id);
  if (!bill.orderIds.length || bill.total <= 0) return { error: "There's nothing to pay." } as const;
  if (bill.inKitchen) return { error: "Some food is still being prepared. You can pay once it's on your table." } as const;

  const p = await db.transaction(async (tx) => {
    await tx
      .update(schema.payments)
      .set({ status: "cancelled" })
      .where(and(eq(schema.payments.sessionId, session.id), eq(schema.payments.status, "pending")));
    const [row] = await tx
      .insert(schema.payments)
      .values({
        sessionId: session.id,
        tableId: session.tableId,
        orderIds: bill.orderIds,
        subtotal: bill.subtotal,
        tax: bill.tax,
        amount: bill.total,
        method,
        provider,
      })
      .returning();
    return row;
  });
  await publish(["kitchen", tableTopic(session.tableId)]);
  return { payment: p } as const;
}

"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { getOrderDetail, type OrderDetail } from "@/lib/orders-admin";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/payment-methods";
import { publish } from "@/lib/realtime";
import { tableTopic } from "@/lib/tables";

export async function loadOrderDetail(id: string): Promise<OrderDetail | null> {
  await assertPermission("orders.manage");
  return getOrderDetail(id);
}

async function announce(o: { id: string; tableId: number | null }) {
  await publish(["kitchen", `order:${o.id}`, ...(o.tableId ? [tableTopic(o.tableId)] : [])]);
  refresh();
}


/**
 * Record that an order was paid. The order's status doesn't change; the
 * payment is written to the timeline (who, how, when).
 */
export async function markPaid(id: string, method: PaymentMethod, reference?: string): Promise<{ error?: string }> {
  const me = await assertPermission("orders.manage");
  if (!z.uuid().safeParse(id).success || !PAYMENT_METHODS.includes(method)) return { error: "Invalid request" };
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  if (!o) return { error: "Order not found" };
  if (o.status === "rejected" || o.status === "cancelled") return { error: "This order was cancelled, there's nothing to collect." };
  if (o.paymentStatus === "paid") return { error: "Already marked paid." };

  const ref = reference?.trim().slice(0, 60);
  await db.transaction(async (tx) => {
    await tx.update(schema.orders).set({ paymentStatus: "paid", paymentMethod: method, updatedAt: new Date() }).where(eq(schema.orders.id, id));
    await tx.insert(schema.orderEvents).values({
      orderId: id,
      status: o.status,
      actor: `${me.role}:${me.name}`,
      note: `Paid · ${method}${ref ? ` · ref ${ref}` : ""}`,
    });
  });
  await announce(o);
  return {};
}

/** Cancel with a reason. Orders are never deleted; the reason stays on the timeline. */
export async function cancelOrder(id: string, reason: string): Promise<{ error?: string }> {
  const me = await assertPermission("orders.manage");
  if (!z.uuid().safeParse(id).success) return { error: "Invalid request" };
  const why = reason.trim().slice(0, 200);
  if (why.length < 3) return { error: "Please give a reason." };
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  if (!o) return { error: "Order not found" };
  if (o.status === "rejected" || o.status === "cancelled") return { error: "Already cancelled." };

  await db.transaction(async (tx) => {
    await tx.update(schema.orders).set({ status: "cancelled", updatedAt: new Date() }).where(eq(schema.orders.id, id));
    await tx.insert(schema.orderEvents).values({
      orderId: id,
      status: "cancelled",
      actor: `${me.role}:${me.name}`,
      note: o.paymentStatus === "paid" ? `${why} · was already paid, refund needed` : why,
    });
  });
  await announce(o);
  return {};
}

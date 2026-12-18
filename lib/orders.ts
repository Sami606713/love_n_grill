import "server-only";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";

export type OrderStatus = (typeof schema.orderStatusEnum.enumValues)[number];

/** Full order for the tracking page. Not cached: status changes constantly. */
export async function getOrder(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  if (!order) return null;
  const [items, events] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, id)).orderBy(asc(schema.orderItems.id)),
    db.select().from(schema.orderEvents).where(eq(schema.orderEvents.orderId, id)).orderBy(asc(schema.orderEvents.createdAt)),
  ]);
  return { ...order, items, events };
}

export const orderCode = (n: number) => `LG-${n}`;

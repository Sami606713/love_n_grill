"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { onlineOrdering } from "@/lib/hours";
import { getDeliveryZones, getSettings } from "@/lib/menu";
import { buildOrderLines, estimateEta, toOrderItemRows } from "@/lib/order-builder";
import { publish } from "@/lib/realtime";

const lineSchema = z.object({
  itemId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable(),
  modifierIds: z.array(z.number().int().positive()).max(30),
  quantity: z.number().int().min(1).max(50),
  note: z.string().trim().max(200),
});

const orderSchema = z
  .object({
    type: z.enum(["takeaway", "delivery"]),
    name: z.string().trim().min(2, "Please enter your name").max(80),
    phone: z
      .string()
      .transform((v) => v.replace(/[\s-]/g, ""))
      .pipe(z.string().regex(/^(\+92|0092|92|0)3\d{9}$/, "Enter a valid Pakistani mobile number, e.g. 0319 9921117")),
    address: z.string().trim().max(300).optional(),
    zoneId: z.number().int().positive().optional(),
    notes: z.string().trim().max(500).optional(),
    paymentMethod: z.enum(["cash", "card", "jazzcash", "easypaisa"]),
    idempotencyKey: z.string().min(8).max(100),
    lines: z.array(lineSchema).min(1, "Your cart is empty").max(60),
  })
  .superRefine((v, ctx) => {
    if (v.type === "delivery") {
      if (!v.address || v.address.length < 8) ctx.addIssue({ code: "custom", path: ["address"], message: "Please enter your full delivery address" });
      if (!v.zoneId) ctx.addIssue({ code: "custom", path: ["zoneId"], message: "Please choose your delivery area" });
    }
  });

export type PlaceOrderInput = z.input<typeof orderSchema>;
export type PlaceOrderResult =
  | { ok: true; orderId: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { ok: false, error: Object.values(fieldErrors)[0] ?? "Please check your details", fieldErrors };
  }
  const data = parsed.data;

  // Same checkout submitted twice → return the order we already created.
  const [existing] = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(eq(schema.orders.idempotencyKey, data.idempotencyKey));
  if (existing) return { ok: true, orderId: existing.id };

  const settings = await getSettings();
  const ordering = onlineOrdering(settings, new Date());
  if (!ordering.open) return { ok: false, error: ordering.reason };

  // Prices are always recalculated on the server.
  const built = await buildOrderLines(data.lines.map((l) => ({ ...l, note: l.note || null })));
  if (!built.ok) return { ok: false, error: built.error };
  const builtLines = built.lines;

  const subtotal = builtLines.reduce((s, l) => s + l.lineTotal, 0);

  let deliveryFee = 0;
  if (data.type === "delivery") {
    const zone = (await getDeliveryZones()).find((z) => z.id === data.zoneId);
    if (!zone) return { ok: false, error: "We don't deliver to that area yet.", fieldErrors: { zoneId: "Choose a delivery area" } };
    if (subtotal < zone.minOrder) {
      return { ok: false, error: `Minimum order for ${zone.name} is Rs ${zone.minOrder.toLocaleString("en-PK")}.` };
    }
    deliveryFee = zone.fee;
  }

  const tax = Math.round((subtotal * settings.taxPercent) / 100);
  const total = subtotal + deliveryFee + tax;

  const eta = await estimateEta(builtLines, data.type === "delivery" ? 20 : 0);

  const orderId = await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(schema.orders)
      .values({
        type: data.type,
        customerName: data.name,
        customerPhone: data.phone,
        address: data.type === "delivery" ? data.address : null,
        deliveryZoneId: data.type === "delivery" ? data.zoneId : null,
        notes: data.notes || null,
        subtotal,
        deliveryFee,
        tax,
        total,
        paymentMethod: data.paymentMethod,
        paymentStatus: data.paymentMethod === "cash" || data.paymentMethod === "card" ? "unpaid" : "pending",
        etaMinutes: eta,
        idempotencyKey: data.idempotencyKey,
      })
      .onConflictDoNothing({ target: schema.orders.idempotencyKey })
      .returning({ id: schema.orders.id });

    if (!order) {
      // A parallel request with the same key won the race.
      const [dup] = await tx.select({ id: schema.orders.id }).from(schema.orders).where(eq(schema.orders.idempotencyKey, data.idempotencyKey));
      return dup.id;
    }

    await tx.insert(schema.orderItems).values(toOrderItemRows(order.id, builtLines));
    await tx.insert(schema.orderEvents).values({ orderId: order.id, status: "placed", actor: "customer" });
    return order.id;
  });

  await publish(["kitchen", `order:${orderId}`]);
  return { ok: true, orderId };
}

/** Light-weight status read used by the tracking page after a live update. */
export async function getOrderStatus(orderId: string) {
  if (!z.uuid().safeParse(orderId).success) return null;
  const [order] = await db
    .select({ status: schema.orders.status, etaMinutes: schema.orders.etaMinutes, updatedAt: schema.orders.updatedAt })
    .from(schema.orders)
    .where(eq(schema.orders.id, orderId));
  return order ?? null;
}

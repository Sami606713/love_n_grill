"use server";

import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getMenu, getSettings, getWifi } from "@/lib/menu";
import { buildOrderLines, estimateEta, toOrderItemRows } from "@/lib/order-builder";
import { unitPrice } from "@/lib/pricing";
import { publish } from "@/lib/realtime";
import type { ServiceKind, TablePaid, TableState } from "@/lib/table-types";
import {
  GUEST_COLORS,
  currentGuest,
  findOpenSession,
  findTable,
  getOrOpenSession,
  readGuestId,
  tableTopic,
  writeGuestCookie,
} from "@/lib/tables";

const MAX_CODE_TRIES = 5;
const LOCK_MINUTES = 10;

type Ctx = NonNullable<Awaited<ReturnType<typeof loadCtx>>>;

/** Table + open visit + this phone's guest (any may be missing). */
async function loadCtx(code: string) {
  const table = await findTable(code);
  if (!table) return null;
  const session = await findOpenSession(table.id);
  const guest = session ? await currentGuest(session.id) : null;
  return { table, session, guest };
}

async function requireGuest(code: string) {
  const ctx = await loadCtx(code);
  if (!ctx?.session || !ctx.guest) throw new Error("Please scan the table QR again.");
  return ctx as Ctx & { session: NonNullable<Ctx["session"]>; guest: NonNullable<Ctx["guest"]> };
}

async function buildState(ctx: Ctx): Promise<TableState> {
  const tableInfo = { number: ctx.table.number, area: ctx.table.area };
  if (!ctx.session || !ctx.guest) return { joined: false, table: tableInfo, paid: await recentlyPaid(ctx.table.id) };
  const sessionId = ctx.session.id;

  const [guests, cartRows, orderRows, requests, menu, wifi, [lastPayment]] = await Promise.all([
    db.select().from(schema.sessionGuests).where(eq(schema.sessionGuests.sessionId, sessionId)).orderBy(asc(schema.sessionGuests.createdAt)),
    db.select().from(schema.sessionCartItems).where(eq(schema.sessionCartItems.sessionId, sessionId)).orderBy(asc(schema.sessionCartItems.id)),
    db.select().from(schema.orders).where(eq(schema.orders.sessionId, sessionId)).orderBy(desc(schema.orders.createdAt)),
    db
      .select({ kind: schema.serviceRequests.kind })
      .from(schema.serviceRequests)
      .where(and(eq(schema.serviceRequests.sessionId, sessionId), eq(schema.serviceRequests.status, "open"))),
    getMenu(),
    getWifi(),
    db.select().from(schema.payments).where(eq(schema.payments.sessionId, sessionId)).orderBy(desc(schema.payments.createdAt)).limit(1),
  ]);

  const items = orderRows.length
    ? await db
        .select({
          id: schema.orderItems.id,
          orderId: schema.orderItems.orderId,
          name: schema.orderItems.name,
          quantity: schema.orderItems.quantity,
          variantLabel: schema.orderItems.variantLabel,
          modifiers: schema.orderItems.modifiers,
          status: schema.orderItems.status,
          station: schema.stations.name,
        })
        .from(schema.orderItems)
        .leftJoin(schema.stations, eq(schema.stations.id, schema.orderItems.stationId))
        .where(inArray(schema.orderItems.orderId, orderRows.map((o) => o.id)))
        .orderBy(asc(schema.orderItems.id))
    : [];

  const menuItems = new Map(menu.flatMap((c) => c.items).map((i) => [i.id, i]));

  return {
    joined: true,
    table: tableInfo,
    me: {
      id: ctx.guest.id,
      name: ctx.guest.name,
      color: ctx.guest.color,
      verified: !!ctx.guest.verifiedAt,
      lockedUntil: ctx.guest.lockedUntil && ctx.guest.lockedUntil > new Date() ? ctx.guest.lockedUntil.toISOString() : null,
    },
    guests: guests.map((g) => ({ id: g.id, name: g.name, color: g.color, isMe: g.id === ctx.guest!.id })),
    cart: cartRows.map((r) => {
      const item = menuItems.get(r.itemId);
      const variant = item?.variants.find((v) => v.id === r.variantId) ?? null;
      const options = item ? item.modifierGroups.flatMap((g) => g.options).filter((o) => r.modifierIds.includes(o.id)) : [];
      return {
        id: r.id,
        guestId: r.guestId,
        itemId: r.itemId,
        name: item?.name ?? "Removed item",
        image: item?.image ?? null,
        details: [variant?.label, ...options.map((o) => o.label)].filter(Boolean).join(" · "),
        note: r.note,
        quantity: r.quantity,
        unitPrice: item ? unitPrice(item, variant, options) : 0,
        available: !!item?.isAvailable,
      };
    }),
    orders: orderRows.map((o) => ({
      id: o.id,
      code: `LG-${o.number}`,
      status: o.status,
      etaMinutes: o.etaMinutes,
      createdAt: o.createdAt.toISOString(),
      total: o.total,
      items: items
        .filter((i) => i.orderId === o.id)
        .map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          details: [i.variantLabel, ...i.modifiers.map((m) => m.label)].filter(Boolean).join(" · "),
          status: i.status,
          station: i.station,
        })),
    })),
    openRequests: [...new Set(requests.map((r) => r.kind).filter((k): k is ServiceKind => k !== "security"))],
    payment:
      lastPayment && (lastPayment.status === "pending" || lastPayment.status === "failed")
        ? { method: lastPayment.method, amount: lastPayment.amount, status: lastPayment.status, online: lastPayment.provider !== "counter" }
        : null,
    wifi,
  };
}

/** If this phone's visit at this table was just paid, the thank-you details. */
async function recentlyPaid(tableId: number): Promise<TablePaid | null> {
  const gid = await readGuestId();
  if (!gid || !/^[0-9a-f-]{36}$/.test(gid)) return null;
  const [row] = await db
    .select({ p: schema.payments })
    .from(schema.sessionGuests)
    .innerJoin(schema.payments, eq(schema.payments.sessionId, schema.sessionGuests.sessionId))
    .where(and(eq(schema.sessionGuests.id, gid), eq(schema.payments.tableId, tableId), eq(schema.payments.status, "paid"), gte(schema.payments.paidAt, new Date(Date.now() - 2 * 60 * 60 * 1000))))
    .orderBy(desc(schema.payments.paidAt))
    .limit(1);
  return row ? { amount: row.p.amount, receipt: `R-${row.p.number}`, method: row.p.method } : null;
}

/* ───────────── Joining ───────────── */

/** Read-only refresh. Returns joined:false when this phone hasn't joined the current visit. */
export async function getTableState(code: string): Promise<TableState | null> {
  const ctx = await loadCtx(code);
  return ctx ? buildState(ctx) : null;
}

/** Called when the QR page opens: opens the visit if needed and adds this phone as a guest. */
export async function enterTable(code: string): Promise<TableState | null> {
  const table = await findTable(code);
  if (!table) return null;
  const session = await getOrOpenSession(table.id);
  let guest = await currentGuest(session.id);

  if (!guest) {
    const count = await db.$count(schema.sessionGuests, eq(schema.sessionGuests.sessionId, session.id));
    [guest] = await db
      .insert(schema.sessionGuests)
      .values({ sessionId: session.id, name: `Guest ${count + 1}`, color: GUEST_COLORS[count % GUEST_COLORS.length] })
      .returning();
    await writeGuestCookie(guest.id);
    await publish([tableTopic(table.id)]);
  }
  return buildState({ table, session, guest });
}

export async function setMyName(code: string, name: string) {
  const ctx = await requireGuest(code);
  const clean = name.trim().slice(0, 24);
  if (clean.length < 1) return;
  await db.update(schema.sessionGuests).set({ name: clean }).where(eq(schema.sessionGuests.id, ctx.guest.id));
  await publish([tableTopic(ctx.table.id)]);
}

/* ───────────── Shared cart ───────────── */

const cartLineSchema = z.object({
  itemId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable(),
  modifierIds: z.array(z.number().int().positive()).max(30),
  quantity: z.number().int().min(1).max(30),
  note: z.string().trim().max(200),
});

export async function addToTableCart(code: string, line: z.input<typeof cartLineSchema>): Promise<{ error?: string }> {
  const ctx = await requireGuest(code);
  const parsed = cartLineSchema.safeParse(line);
  if (!parsed.success) return { error: "Couldn't add that item." };

  // Validate the choice now so the cart never holds an impossible line.
  const check = await buildOrderLines([{ ...parsed.data, note: parsed.data.note || null }]);
  if (!check.ok) return { error: check.error };

  await db.insert(schema.sessionCartItems).values({
    sessionId: ctx.session.id,
    guestId: ctx.guest.id,
    itemId: parsed.data.itemId,
    variantId: parsed.data.variantId,
    modifierIds: parsed.data.modifierIds,
    quantity: parsed.data.quantity,
    note: parsed.data.note || null,
  });
  await publish([tableTopic(ctx.table.id)]);
  return {};
}

/** Change quantity (0 removes). Guests can only change their own lines. */
export async function setTableCartQuantity(code: string, lineId: number, quantity: number) {
  const ctx = await requireGuest(code);
  const where = and(
    eq(schema.sessionCartItems.id, lineId),
    eq(schema.sessionCartItems.sessionId, ctx.session.id),
    eq(schema.sessionCartItems.guestId, ctx.guest.id),
  );
  if (quantity <= 0) await db.delete(schema.sessionCartItems).where(where);
  else await db.update(schema.sessionCartItems).set({ quantity: Math.min(quantity, 30) }).where(where);
  await publish([tableTopic(ctx.table.id)]);
}

/* ───────────── Table code ───────────── */

export async function verifyTableCode(code: string, pin: string): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireGuest(code);
  const g = ctx.guest;
  if (g.verifiedAt) return { ok: true };
  if (g.lockedUntil && g.lockedUntil > new Date()) {
    return { ok: false, error: "Too many wrong codes. A waiter is on the way to help." };
  }
  if (ctx.table.pin && pin.trim() === ctx.table.pin) {
    await db.update(schema.sessionGuests).set({ verifiedAt: new Date(), failedAttempts: 0 }).where(eq(schema.sessionGuests.id, g.id));
    return { ok: true };
  }

  const tries = g.failedAttempts + 1;
  if (tries >= MAX_CODE_TRIES) {
    await db
      .update(schema.sessionGuests)
      .set({ failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) })
      .where(eq(schema.sessionGuests.id, g.id));
    await db.insert(schema.serviceRequests).values({ tableId: ctx.table.id, sessionId: ctx.session.id, guestId: g.id, kind: "security" });
    await publish(["kitchen", tableTopic(ctx.table.id)]);
    return { ok: false, error: "Too many wrong codes. Ordering is paused for 10 minutes and a waiter has been told." };
  }
  await db.update(schema.sessionGuests).set({ failedAttempts: tries }).where(eq(schema.sessionGuests.id, g.id));
  return { ok: false, error: `That code doesn't match. ${MAX_CODE_TRIES - tries} tries left.` };
}

/* ───────────── Sending to the kitchen ───────────── */

export async function sendTableOrder(code: string, idempotencyKey: string): Promise<{ ok: boolean; error?: string; needsCode?: boolean }> {
  const ctx = await requireGuest(code);
  if (!/^[\w-]{8,100}$/.test(idempotencyKey)) return { ok: false, error: "Please try again." };

  const [dup] = await db.select({ id: schema.orders.id }).from(schema.orders).where(eq(schema.orders.idempotencyKey, idempotencyKey));
  if (dup) return { ok: true };

  if (!ctx.guest.verifiedAt) return { ok: false, needsCode: true };
  const [paying] = await db
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .where(and(eq(schema.payments.sessionId, ctx.session.id), eq(schema.payments.status, "pending")));
  if (paying) return { ok: false, error: "The bill is being paid. Choose \"Pay another way\" on the bill to order more first." };
  // Online pause and opening hours don't apply: the guest is already sitting in the restaurant.
  const settings = await getSettings();

  const cartRows = await db.select().from(schema.sessionCartItems).where(eq(schema.sessionCartItems.sessionId, ctx.session.id));
  if (!cartRows.length) return { ok: false, error: "The table cart is empty." };

  const built = await buildOrderLines(cartRows.map((r) => ({ itemId: r.itemId, variantId: r.variantId, modifierIds: r.modifierIds, quantity: r.quantity, note: r.note })));
  if (!built.ok) return { ok: false, error: built.error };

  const subtotal = built.lines.reduce((s, l) => s + l.lineTotal, 0);
  const tax = Math.round((subtotal * settings.taxPercent) / 100);
  const eta = await estimateEta(built.lines);

  const orderId = await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(schema.orders)
      .values({
        type: "dine_in",
        customerName: `Table ${ctx.table.number}`,
        customerPhone: null,
        tableId: ctx.table.id,
        sessionId: ctx.session.id,
        subtotal,
        tax,
        total: subtotal + tax,
        paymentMethod: "cash",
        paymentStatus: "unpaid",
        etaMinutes: eta,
        idempotencyKey,
      })
      .onConflictDoNothing({ target: schema.orders.idempotencyKey })
      .returning({ id: schema.orders.id });
    if (!order) return null;
    await tx.insert(schema.orderItems).values(toOrderItemRows(order.id, built.lines));
    await tx.insert(schema.orderEvents).values({ orderId: order.id, status: "placed", actor: `table ${ctx.table.number} · ${ctx.guest.name}` });
    // Only the lines that were sent are removed, so anything added meanwhile stays.
    await tx.delete(schema.sessionCartItems).where(inArray(schema.sessionCartItems.id, cartRows.map((r) => r.id)));
    return order.id;
  });

  await publish(["kitchen", tableTopic(ctx.table.id), ...(orderId ? [`order:${orderId}`] : [])]);
  return { ok: true };
}

/* ───────────── Service requests ───────────── */

export async function requestService(code: string, kind: ServiceKind) {
  const ctx = await requireGuest(code);
  if (!["waiter", "water", "tissues", "bill"].includes(kind)) return;
  const [open] = await db
    .select({ id: schema.serviceRequests.id })
    .from(schema.serviceRequests)
    .where(and(eq(schema.serviceRequests.sessionId, ctx.session.id), eq(schema.serviceRequests.kind, kind), eq(schema.serviceRequests.status, "open")));
  if (!open) {
    await db.insert(schema.serviceRequests).values({ tableId: ctx.table.id, sessionId: ctx.session.id, guestId: ctx.guest.id, kind });
  }
  await publish(["kitchen", tableTopic(ctx.table.id)]);
}

/** Unavailable item ids, so table menus can grey out sold-out dishes live. */
export async function getSoldOut(): Promise<number[]> {
  const menu = await getMenu();
  return menu.flatMap((c) => c.items).filter((i) => !i.isAvailable).map((i) => i.id);
}


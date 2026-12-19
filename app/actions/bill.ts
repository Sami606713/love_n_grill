"use server";

import { randomInt } from "node:crypto";
import { and, desc, eq, gte, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { createPayment, getSessionBill, settlePayment, type Bill } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { activeGateway } from "@/lib/payment-gateway";
import { PAYMENT_METHODS, isCounterMethod, type PaymentMethod } from "@/lib/payment-methods";
import { publish } from "@/lib/realtime";
import { currentGuest, findOpenSession, findTable, tableTopic } from "@/lib/tables";

/* ───────────── Guest (table QR) ───────────── */

async function guestSession(code: string) {
  const table = await findTable(code);
  const session = table ? await findOpenSession(table.id) : null;
  const guest = session ? await currentGuest(session.id) : null;
  if (!table || !session || !guest) throw new Error("Please scan the table QR again.");
  return { table, session };
}

export type MyBill = Bill & {
  /** Online methods (JazzCash, Easypaisa, bank, card online) are available. */
  online: boolean;
  demo: boolean;
};

export async function getMyBill(code: string): Promise<MyBill> {
  const { session } = await guestSession(code);
  const gateway = activeGateway();
  return { ...(await getSessionBill(session.id)), online: gateway !== null, demo: gateway === "demo" };
}

export async function payBill(code: string, method: PaymentMethod): Promise<{ error?: string }> {
  const { table, session } = await guestSession(code);
  if (!PAYMENT_METHODS.includes(method)) return { error: "Choose how you'd like to pay." };
  const gateway = activeGateway();
  if (!isCounterMethod(method) && !gateway) return { error: "Online payment isn't available yet. Please pay cash or card." };
  const r = await createPayment({ id: session.id, tableId: table.id }, method, isCounterMethod(method) ? "counter" : gateway!);
  return "error" in r ? { error: r.error } : {};
}

export async function cancelMyPayment(code: string) {
  const { table, session } = await guestSession(code);
  await db
    .update(schema.payments)
    .set({ status: "cancelled" })
    .where(and(eq(schema.payments.sessionId, session.id), eq(schema.payments.status, "pending")));
  await publish(["kitchen", tableTopic(table.id)]);
}

/**
 * DEMO ONLY: stands in for the gateway's server telling us "paid" / "declined".
 * Refused unless PAYMENT_GATEWAY=demo, so it can never mark a real payment paid.
 */
export async function demoGatewayResult(code: string, approve: boolean): Promise<{ error?: string }> {
  if (activeGateway() !== "demo") return { error: "Not available" };
  const { table, session } = await guestSession(code);
  const [p] = await db
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.sessionId, session.id), eq(schema.payments.status, "pending"), eq(schema.payments.provider, "demo")));
  if (!p) return { error: "No payment in progress." };
  if (!approve) {
    await db.update(schema.payments).set({ status: "failed" }).where(eq(schema.payments.id, p.id));
    await publish(["kitchen", tableTopic(table.id)]);
    return {};
  }
  await settlePayment(p.id, "gateway:demo", `DEMO-${randomInt(1e7, 1e8)}`);
  return {};
}

/* ───────────── Staff (counter & service screen) ───────────── */

export type CounterPayment = {
  id: string;
  receipt: string;
  table: number;
  method: PaymentMethod;
  provider: string;
  amount: number;
  status: "pending" | "paid";
  createdAt: string;
  paidAt: string | null;
  printedAt: string | null;
  confirmedBy: string | null;
};

export async function getCounter(): Promise<{ pending: CounterPayment[]; paid: CounterPayment[] }> {
  await assertPermission("payments.confirm");
  const since = new Date(Date.now() - 18 * 60 * 60 * 1000);
  const rows = await db
    .select({ p: schema.payments, table: schema.diningTables.number })
    .from(schema.payments)
    .innerJoin(schema.diningTables, eq(schema.diningTables.id, schema.payments.tableId))
    .where(and(inArray(schema.payments.status, ["pending", "paid"]), gte(schema.payments.createdAt, since)))
    .orderBy(desc(schema.payments.createdAt))
    .limit(80);
  const map = (r: (typeof rows)[number]): CounterPayment => ({
    id: r.p.id,
    receipt: `R-${r.p.number}`,
    table: r.table,
    method: r.p.method,
    provider: r.p.provider,
    amount: r.p.amount,
    status: r.p.status as "pending" | "paid",
    createdAt: r.p.createdAt.toISOString(),
    paidAt: r.p.paidAt?.toISOString() ?? null,
    printedAt: r.p.printedAt?.toISOString() ?? null,
    confirmedBy: r.p.confirmedBy,
  });
  return { pending: rows.filter((r) => r.p.status === "pending").map(map).reverse(), paid: rows.filter((r) => r.p.status === "paid").map(map) };
}

/** Staff took the cash / card payment at the table. Online payments are confirmed only by the gateway. */
export async function confirmPayment(id: string): Promise<{ error?: string }> {
  const me = await assertPermission("payments.confirm");
  if (!z.uuid().safeParse(id).success) return { error: "Unknown payment" };
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, id));
  if (!p || p.status !== "pending") return { error: "This payment is no longer waiting." };
  if (p.provider !== "counter") return { error: "Online payments confirm themselves when the money arrives." };
  await settlePayment(id, `${me.role}:${me.name}`);
  return {};
}

export async function rejectPayment(id: string) {
  await assertPermission("payments.confirm");
  if (!z.uuid().safeParse(id).success) return;
  const [p] = await db
    .update(schema.payments)
    .set({ status: "cancelled" })
    .where(and(eq(schema.payments.id, id), eq(schema.payments.status, "pending")))
    .returning({ tableId: schema.payments.tableId });
  if (p) await publish(["kitchen", tableTopic(p.tableId)]);
}

/** The first counter screen to call this prints the receipt; others skip it. */
export async function claimPrint(id: string): Promise<boolean> {
  await assertPermission("payments.confirm");
  if (!z.uuid().safeParse(id).success) return false;
  const [p] = await db
    .update(schema.payments)
    .set({ printedAt: new Date() })
    .where(and(eq(schema.payments.id, id), eq(schema.payments.status, "paid"), isNull(schema.payments.printedAt)))
    .returning({ id: schema.payments.id });
  return !!p;
}

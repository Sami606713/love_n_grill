"use server";

import { endVisit } from "@/lib/billing";
import { and, eq, inArray } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { publish } from "@/lib/realtime";
import { findOpenSession, newQrCode, newTablePin, tableTopic } from "@/lib/tables";

const tableSchema = z.object({
  number: z.number().int().min(1).max(999),
  area: z.string().trim().max(40),
  seats: z.number().int().min(1).max(40),
});

export async function createTable(input: z.input<typeof tableSchema>): Promise<{ error?: string }> {
  await assertPermission("tables.manage");
  const parsed = tableSchema.safeParse(input);
  if (!parsed.success) return { error: "Check the table number and seats." };
  const rows = await db
    .insert(schema.diningTables)
    .values({ ...parsed.data, area: parsed.data.area || null, qrCode: newQrCode(), pin: newTablePin() })
    .onConflictDoNothing({ target: schema.diningTables.number })
    .returning({ id: schema.diningTables.id });
  if (!rows.length) return { error: `Table ${parsed.data.number} already exists.` };
  refresh();
  return {};
}

export async function updateTable(id: number, input: z.input<typeof tableSchema>): Promise<{ error?: string }> {
  await assertPermission("tables.manage");
  const parsed = tableSchema.safeParse(input);
  if (!parsed.success) return { error: "Check the table number and seats." };
  try {
    await db.update(schema.diningTables).set({ ...parsed.data, area: parsed.data.area || null }).where(eq(schema.diningTables.id, id));
  } catch {
    return { error: `Table ${parsed.data.number} already exists.` };
  }
  refresh();
  return {};
}

/** New QR link. The old printed QR stops working, so the stand must be reprinted. */
export async function newTableQr(id: number) {
  await assertPermission("tables.manage");
  await db.update(schema.diningTables).set({ qrCode: newQrCode() }).where(eq(schema.diningTables.id, id));
  refresh();
}

/**
 * Delete a table. Only allowed if it never had an order or payment: those are
 * permanent records that point to the table. Scans without orders (empty
 * visits, carts, waiter calls) are removed with it.
 */
export async function deleteTable(id: number): Promise<{ error?: string }> {
  await assertPermission("tables.manage");
  if (!Number.isInteger(id)) return { error: "Unknown table" };
  const [[order], [payment]] = await Promise.all([
    db.select({ id: schema.orders.id }).from(schema.orders).where(eq(schema.orders.tableId, id)).limit(1),
    db.select({ id: schema.payments.id }).from(schema.payments).where(eq(schema.payments.tableId, id)).limit(1),
  ]);
  if (order || payment) return { error: "This table has order history, so it can't be deleted. Disable it instead: its QR stops working." };

  await db.transaction(async (tx) => {
    const visits = await tx.select({ id: schema.diningSessions.id }).from(schema.diningSessions).where(eq(schema.diningSessions.tableId, id));
    const visitIds = visits.map((v) => v.id);
    await tx.delete(schema.serviceRequests).where(eq(schema.serviceRequests.tableId, id));
    if (visitIds.length) {
      await tx.delete(schema.sessionCartItems).where(inArray(schema.sessionCartItems.sessionId, visitIds));
      await tx.delete(schema.sessionGuests).where(inArray(schema.sessionGuests.sessionId, visitIds));
      await tx.delete(schema.diningSessions).where(inArray(schema.diningSessions.id, visitIds));
    }
    await tx.delete(schema.diningTables).where(eq(schema.diningTables.id, id));
  });
  await publish(["kitchen", tableTopic(id)]);
  refresh();
  return {};
}

export async function setTableActive(id: number, isActive: boolean) {
  await assertPermission("tables.manage");
  await db.update(schema.diningTables).set({ isActive }).where(eq(schema.diningTables.id, id));
  refresh();
}

/** End the current visit (after the bill). The next scan starts a fresh visit. */
export async function closeVisit(tableId: number) {
  await assertPermission("tables.close");
  const session = await findOpenSession(tableId);
  if (!session) return;
  await db.transaction(async (tx) => {
    await tx.update(schema.payments).set({ status: "cancelled" }).where(and(eq(schema.payments.sessionId, session.id), eq(schema.payments.status, "pending")));
    await endVisit(tx, session.id);
  });
  await publish(["kitchen", tableTopic(tableId)]);
  refresh();
}

const wifiSchema = z.object({
  ssid: z.string().trim().max(32),
  password: z.string().max(63),
  security: z.enum(["WPA", "WEP", "nopass"]),
});

export async function saveWifi(input: z.input<typeof wifiSchema>): Promise<{ error?: string }> {
  await assertPermission("wifi.manage");
  const parsed = wifiSchema.safeParse(input);
  if (!parsed.success) return { error: "Wi-Fi name is max 32 characters, password max 63." };
  const { ssid, password, security } = parsed.data;
  if (ssid && security === "WPA" && password.length > 0 && password.length < 8) return { error: "WPA passwords need at least 8 characters." };
  await db
    .update(schema.settings)
    .set({ wifiSsid: ssid || null, wifiPassword: security === "nopass" ? null : password || null, wifiSecurity: security })
    .where(eq(schema.settings.id, 1));
  updateTag("settings");
  return {};
}

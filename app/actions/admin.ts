"use server";

import { and, eq } from "drizzle-orm";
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

/** New 4-digit code on the stand. Phones already verified this visit keep working. */
export async function newTableCode(id: number) {
  await assertPermission("tables.manage");
  await db.update(schema.diningTables).set({ pin: newTablePin() }).where(eq(schema.diningTables.id, id));
  refresh();
}

/** New QR link. The old printed QR stops working, so the stand must be reprinted. */
export async function newTableQr(id: number) {
  await assertPermission("tables.manage");
  await db.update(schema.diningTables).set({ qrCode: newQrCode() }).where(eq(schema.diningTables.id, id));
  refresh();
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
    await tx.update(schema.diningSessions).set({ status: "closed", closedAt: new Date() }).where(eq(schema.diningSessions.id, session.id));
    await tx
      .update(schema.serviceRequests)
      .set({ status: "done", resolvedAt: new Date() })
      .where(and(eq(schema.serviceRequests.sessionId, session.id), eq(schema.serviceRequests.status, "open")));
    await tx.delete(schema.sessionCartItems).where(eq(schema.sessionCartItems.sessionId, session.id));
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

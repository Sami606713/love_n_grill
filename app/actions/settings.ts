"use server";

import { eq } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { summarizeHours } from "@/lib/hours";

type Result = { error?: string };

async function changed() {
  // Website (checkout, footer, contact) and the admin screens pick up the change.
  updateTag("settings");
  refresh();
}

const first = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form";

/* ───────────── Online ordering ───────────── */

/** Pause for N minutes, pause until resumed ("off"), or resume ("on"). */
export async function setOnlineOrdering(mode: "on" | "off" | 30 | 60 | 120): Promise<Result> {
  await assertPermission("settings.manage");
  if (mode === "on") await db.update(schema.settings).set({ acceptingOrders: true, pausedUntil: null }).where(eq(schema.settings.id, 1));
  else if (mode === "off") await db.update(schema.settings).set({ acceptingOrders: false, pausedUntil: null }).where(eq(schema.settings.id, 1));
  else if ([30, 60, 120].includes(mode)) {
    await db
      .update(schema.settings)
      .set({ acceptingOrders: true, pausedUntil: new Date(Date.now() + mode * 60_000) })
      .where(eq(schema.settings.id, 1));
  } else return { error: "Invalid choice" };
  await changed();
  return {};
}

/* ───────────── Opening hours ───────────── */

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 12:00");
const hoursSchema = z
  .array(z.object({ closed: z.boolean(), open: time, close: time }))
  .length(7)
  .refine((w) => w.every((d) => d.closed || d.open !== d.close), "Opening and closing time can't be the same");

/** null switches automatic opening/closing off (orders allowed any time unless paused). */
export async function saveHours(input: z.input<typeof hoursSchema> | null): Promise<Result> {
  await assertPermission("settings.manage");
  if (input === null) {
    await db.update(schema.settings).set({ openingHours: null }).where(eq(schema.settings.id, 1));
  } else {
    const parsed = hoursSchema.safeParse(input);
    if (!parsed.success) return { error: first(parsed.error) };
    // The footer and contact page show the summary text.
    await db.update(schema.settings).set({ openingHours: parsed.data, hours: summarizeHours(parsed.data) }).where(eq(schema.settings.id, 1));
  }
  await changed();
  return {};
}

/* ───────────── Restaurant details & tax ───────────── */

const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const url = z
  .string()
  .trim()
  .max(200)
  .refine((v) => !v || /^https:\/\/\S+$/.test(v), "Links must start with https://")
  .transform((v) => v || null);

const infoSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(60),
  tagline: z.string().trim().max(160),
  phone: z.string().trim().min(7, "Phone is required").max(30),
  whatsapp: z.string().trim().regex(/^92\d{10}$/, "WhatsApp number like 923199921117 (no + or spaces)"),
  email: z.email("Enter a valid email").max(120),
  address: z.string().trim().min(5, "Address is required").max(200),
  latitude: opt(20).refine((v) => !v || /^-?\d{1,3}\.\d+$/.test(v), "Latitude like 33.99"),
  longitude: opt(20).refine((v) => !v || /^-?\d{1,3}\.\d+$/.test(v), "Longitude like 72.93"),
  instagram: url,
  tiktok: url,
  taxPercent: z.number().int("Whole numbers only").min(0).max(30, "Tax can be at most 30%"),
});
export type InfoInput = z.input<typeof infoSchema>;

export async function saveInfo(input: InfoInput): Promise<Result> {
  await assertPermission("settings.manage");
  const parsed = infoSchema.safeParse(input);
  if (!parsed.success) return { error: first(parsed.error) };
  await db.update(schema.settings).set(parsed.data).where(eq(schema.settings.id, 1));
  await changed();
  return {};
}

/* ───────────── Delivery zones ───────────── */

const zoneSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(2, "Area name is required").max(60),
  fee: z.number().int().min(0, "Fee can't be negative").max(5000),
  minOrder: z.number().int().min(0).max(50000),
});
export type ZoneInput = z.input<typeof zoneSchema>;

export async function saveZone(input: ZoneInput): Promise<Result> {
  await assertPermission("settings.manage");
  const parsed = zoneSchema.safeParse(input);
  if (!parsed.success) return { error: first(parsed.error) };
  const { id, ...z } = parsed.data;
  if (id) {
    const r = await db.update(schema.deliveryZones).set(z).where(eq(schema.deliveryZones.id, id)).returning({ id: schema.deliveryZones.id });
    if (!r.length) return { error: "Area not found" };
  } else {
    await db.insert(schema.deliveryZones).values(z);
  }
  await changed();
  return {};
}

export async function setZoneActive(id: number, active: boolean): Promise<Result> {
  await assertPermission("settings.manage");
  if (!Number.isInteger(id)) return { error: "Invalid area" };
  await db.update(schema.deliveryZones).set({ isActive: active }).where(eq(schema.deliveryZones.id, id));
  await changed();
  return {};
}

/** Only areas no order ever used can be removed; others are switched off so old orders keep their area. */
export async function deleteZone(id: number): Promise<Result> {
  await assertPermission("settings.manage");
  if (!Number.isInteger(id)) return { error: "Invalid area" };
  const [used] = await db.select({ id: schema.orders.id }).from(schema.orders).where(eq(schema.orders.deliveryZoneId, id)).limit(1);
  if (used) return { error: "Orders were delivered to this area, so it can't be removed. Switch it off instead." };
  await db.delete(schema.deliveryZones).where(eq(schema.deliveryZones.id, id));
  await changed();
  return {};
}

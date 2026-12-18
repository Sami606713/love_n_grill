import "server-only";
import { randomInt } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { db, schema } from "@/lib/db";
import { sign, verify } from "@/lib/signing";

/* ───────────── Codes ───────────── */

const QR_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const newQrCode = () => Array.from({ length: 6 }, () => QR_ALPHABET[randomInt(QR_ALPHABET.length)]).join("");
export const newTablePin = () => String(randomInt(1000, 10000));

/** Public base URL for QR links. */
export async function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export const tableUrl = (base: string, qrCode: string) => `${base}/t/${qrCode}`;

/* ───────────── Lookups ───────────── */

export async function findTable(code: string) {
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return null;
  const [table] = await db
    .select()
    .from(schema.diningTables)
    .where(and(eq(schema.diningTables.qrCode, code), eq(schema.diningTables.isActive, true)));
  return table ?? null;
}

export async function findOpenSession(tableId: number) {
  const [s] = await db
    .select()
    .from(schema.diningSessions)
    .where(and(eq(schema.diningSessions.tableId, tableId), eq(schema.diningSessions.status, "open")));
  return s ?? null;
}

/** The open visit for a table, created on first scan. Safe under races (unique open index). */
export async function getOrOpenSession(tableId: number) {
  const existing = await findOpenSession(tableId);
  if (existing) return existing;
  await db.insert(schema.diningSessions).values({ tableId }).onConflictDoNothing();
  return (await findOpenSession(tableId))!;
}

/* ───────────── Guest cookie ───────────── */

const GUEST_COOKIE = "lng_guest";
type GuestToken = { gid: string };

export async function readGuestId() {
  return verify<GuestToken>((await cookies()).get(GUEST_COOKIE)?.value)?.gid ?? null;
}

export async function writeGuestCookie(gid: string) {
  (await cookies()).set(GUEST_COOKIE, sign({ gid } satisfies GuestToken), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

/** The guest for this visit, if this phone already joined it. */
export async function currentGuest(sessionId: string) {
  const gid = await readGuestId();
  if (!gid || !/^[0-9a-f-]{36}$/.test(gid)) return null;
  const [guest] = await db
    .select()
    .from(schema.sessionGuests)
    .where(and(eq(schema.sessionGuests.id, gid), eq(schema.sessionGuests.sessionId, sessionId)));
  return guest ?? null;
}

export const GUEST_COLORS = ["#ff4d1a", "#b8a2e6", "#5fd07a", "#ffb21a", "#8fc4ee", "#f08fa8", "#f4a77c", "#9cc17c"];

export const tableTopic = (tableId: number) => `table:${tableId}`;

"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { assertPermission, endStaffSession, getStaff, startStaffSession } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { DUMMY_HASH, hashPassword, isStrongEnough, verifyPassword } from "@/lib/password";
import { homeFor, type Role } from "@/lib/permissions";

/* ───────────── Sign in / out ───────────── */

/* Brute-force guard: 5 failed sign-ins for one email or one address → 10-minute lock. */
const failures = new Map<string, { count: number; until: number }>();
const MAX_TRIES = 5;
const LOCK_MS = 10 * 60_000;

function lockedUntil(key: string) {
  const f = failures.get(key);
  return f && f.until > Date.now() ? f.until : 0;
}
function recordFailure(key: string) {
  const f = failures.get(key);
  const count = (f && f.until === 0 ? f.count : 0) + 1;
  failures.set(key, { count, until: count >= MAX_TRIES ? Date.now() + LOCK_MS : 0 });
}

const safeNext = (next: string | undefined) => (next && next.startsWith("/") && !next.startsWith("//") ? next : null);

/**
 * Returns where to go instead of redirecting: the browser then does a full page
 * load, so nothing from the previous person's session stays in memory on a
 * shared tablet.
 */
export async function signIn(email: string, password: string, next?: string): Promise<{ error: string } | { to: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) return { error: "Enter your email and password." };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
  const keys = [`ip:${ip}`, `email:${cleanEmail}`];
  const until = Math.max(...keys.map(lockedUntil));
  if (until) return { error: `Too many failed attempts. Try again in ${Math.ceil((until - Date.now()) / 60_000)} min.` };

  const [user] = await db
    .select({ id: schema.staff.id, role: schema.staff.role, passwordHash: schema.staff.passwordHash, isActive: schema.staff.isActive })
    .from(schema.staff)
    .where(eq(schema.staff.email, cleanEmail));

  // Always run the hash check so response time doesn't reveal whether the email exists.
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.isActive) {
    keys.forEach(recordFailure);
    return { error: user && ok && !user.isActive ? "This account is deactivated. Ask an admin." : "Email or password is incorrect." };
  }

  keys.forEach((k) => failures.delete(k));
  await db.update(schema.staff).set({ lastLoginAt: new Date() }).where(eq(schema.staff.id, user.id));
  await startStaffSession(user.id);
  return { to: safeNext(next) ?? homeFor(user.role) };
}

export async function signOut() {
  await endStaffSession();
}

/* ───────────── Staff management ───────────── */

const roleSchema = z.enum(["admin", "manager", "chef", "waiter"]);

const newStaffSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(60),
  email: z.email("Enter a valid email").transform((e) => e.trim().toLowerCase()),
  role: roleSchema,
  password: z.string().refine(isStrongEnough, "Password needs at least 8 characters"),
});

/** Admins are only managed by admins. */
async function assertCanManage(role: Role) {
  return assertPermission(role === "admin" ? "staff.manage_admins" : "staff.manage");
}

export async function createStaff(input: z.input<typeof newStaffSchema>): Promise<{ error?: string }> {
  const parsed = newStaffSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details" };
  await assertCanManage(parsed.data.role);

  const rows = await db
    .insert(schema.staff)
    .values({
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
      passwordHash: await hashPassword(parsed.data.password),
    })
    .onConflictDoNothing({ target: schema.staff.email })
    .returning({ id: schema.staff.id });
  if (!rows.length) return { error: "Someone already uses that email." };
  refresh();
  return {};
}

async function loadTarget(id: number) {
  const [t] = await db.select({ id: schema.staff.id, role: schema.staff.role }).from(schema.staff).where(eq(schema.staff.id, id));
  if (!t) throw new Error("Unknown staff member");
  return t;
}

export async function changeStaffRole(id: number, role: Role): Promise<{ error?: string }> {
  const parsedRole = roleSchema.safeParse(role);
  if (!parsedRole.success) return { error: "Unknown role" };
  const target = await loadTarget(id);
  const me = await assertCanManage(target.role);
  await assertCanManage(parsedRole.data);
  if (id === me.id) return { error: "You can't change your own role." };
  await db.update(schema.staff).set({ role: parsedRole.data }).where(eq(schema.staff.id, id));
  refresh();
  return {};
}

export async function setStaffActive(id: number, isActive: boolean): Promise<{ error?: string }> {
  const target = await loadTarget(id);
  const me = await assertCanManage(target.role);
  if (id === me.id) return { error: "You can't deactivate yourself." };
  await db.update(schema.staff).set({ isActive }).where(eq(schema.staff.id, id));
  refresh();
  return {};
}

export async function resetStaffPassword(id: number, password: string): Promise<{ error?: string }> {
  const target = await loadTarget(id);
  await assertCanManage(target.role);
  if (!isStrongEnough(password)) return { error: "Password needs at least 8 characters" };
  await db.update(schema.staff).set({ passwordHash: await hashPassword(password) }).where(eq(schema.staff.id, id));
  return {};
}

/** Any signed-in staff member can change their own password. */
export async function changeMyPassword(current: string, next: string): Promise<{ error?: string }> {
  const me = await getStaff();
  if (!me) return { error: "Please sign in again." };
  const [row] = await db.select({ passwordHash: schema.staff.passwordHash }).from(schema.staff).where(eq(schema.staff.id, me.id));
  if (!row || !(await verifyPassword(current, row.passwordHash))) return { error: "Current password is incorrect." };
  if (!isStrongEnough(next)) return { error: "New password needs at least 8 characters" };
  await db.update(schema.staff).set({ passwordHash: await hashPassword(next) }).where(eq(schema.staff.id, me.id));
  return {};
}

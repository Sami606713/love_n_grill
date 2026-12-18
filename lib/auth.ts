import "server-only";
import { and, eq } from "drizzle-orm";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { can, homeFor, type Permission, type Role } from "@/lib/permissions";
import { sign, verify } from "@/lib/signing";

export const STAFF_COOKIE = "lng_staff";
const SESSION_HOURS = 14; // one long shift

export type StaffUser = { id: number; name: string; email: string; role: Role };

type StaffToken = { sid: number; exp: number };

export async function startStaffSession(staffId: number) {
  const exp = Date.now() + SESSION_HOURS * 3600_000;
  (await cookies()).set(STAFF_COOKIE, sign({ sid: staffId, exp } satisfies StaffToken), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(exp),
  });
}

export async function endStaffSession() {
  (await cookies()).delete(STAFF_COOKIE);
}

/** The signed-in staff member, re-checked against the database (so deactivating someone works instantly). */
export async function getStaff(): Promise<StaffUser | null> {
  const token = verify<StaffToken>((await cookies()).get(STAFF_COOKIE)?.value);
  if (!token) return null;
  await io(); // the expiry check reads the clock: do it per request
  if (token.exp < Date.now()) return null;
  const [row] = await db
    .select({ id: schema.staff.id, name: schema.staff.name, email: schema.staff.email, role: schema.staff.role })
    .from(schema.staff)
    .where(and(eq(schema.staff.id, token.sid), eq(schema.staff.isActive, true)));
  return row ?? null;
}

/** For pages: send to sign-in when signed out, or to the person's own home when the role can't see this page. */
export async function requirePermission(permission: Permission, next: string): Promise<StaffUser> {
  const user = await getStaff();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!can(user.role, permission)) redirect(homeFor(user.role));
  return user;
}

/** For server actions: throw instead of redirecting. */
export async function assertPermission(permission: Permission): Promise<StaffUser> {
  const user = await getStaff();
  if (!user || !can(user.role, permission)) throw new Error("Not allowed");
  return user;
}

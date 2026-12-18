import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { Suspense } from "react";
import { StaffManager } from "@/components/staff/staff-manager";
import { StaffShell } from "@/components/staff/staff-shell";
import { requirePermission } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { can } from "@/lib/permissions";

export const metadata: Metadata = { title: "Staff & roles · Love n' Grill", robots: { index: false } };

export default function StaffPage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading…</div>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requirePermission("staff.manage", "/admin/staff");
  const people = await db
    .select({
      id: schema.staff.id,
      name: schema.staff.name,
      email: schema.staff.email,
      role: schema.staff.role,
      isActive: schema.staff.isActive,
      lastLoginAt: schema.staff.lastLoginAt,
    })
    .from(schema.staff)
    .orderBy(asc(schema.staff.name));

  return (
    <StaffShell user={user} active="staff" title="Staff & roles" subtitle="Who can sign in, and what each role can see">
      <StaffManager
        people={people.map((p) => ({ ...p, lastLoginAt: p.lastLoginAt?.toISOString() ?? null }))}
        meId={user.id}
        canManageAdmins={can(user.role, "staff.manage_admins")}
      />
    </StaffShell>
  );
}

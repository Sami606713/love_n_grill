import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountForm } from "@/components/staff/account-form";
import { StaffShell } from "@/components/staff/staff-shell";
import { getStaff } from "@/lib/auth";
import { ROLE_INFO, ROLE_PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = { title: "My account · Love n' Grill", robots: { index: false } };

const PERMISSION_LABEL: Record<string, string> = {
  "kitchen.view": "Open the kitchen screen",
  "orders.accept": "Accept and reject orders",
  "orders.cook": "Cook items and mark them ready",
  "orders.handover": "Serve, hand over and deliver orders",
  "menu.soldout": "Mark items sold out",
  "service.resolve": "Answer customer requests",
  "tables.close": "Close table visits",
  "tables.manage": "Manage tables, codes and QR",
  "wifi.manage": "Change guest Wi-Fi",
  "staff.manage": "Manage staff",
  "staff.manage_admins": "Manage admins",
  "reports.view": "See the dashboard and sales reports",
  "menu.manage": "Edit the menu: dishes, prices and photos",
  "orders.manage": "See order history, mark orders paid and cancel them",
  "settings.manage": "Change opening hours, pause online orders, delivery areas, tax and contact details",
  "payments.confirm": "Confirm cash and card table payments and print receipts",
};

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading…</div>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await getStaff();
  if (!user) redirect("/login?next=/account");
  const initials = user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <StaffShell user={user} active="account" title="My account" subtitle="Your profile, access and password">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-6">
          <section className="rounded-card border border-line bg-surface p-6 shadow-card">
            <div className="flex items-center gap-4">
              <span className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-2 text-lg font-bold text-on-accent">{initials}</span>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{user.name}</p>
                <p className="truncate text-sm text-muted">{user.email}</p>
              </div>
            </div>
            <div className="mt-5 rounded-btn bg-fg/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Role</p>
              <p className="mt-1 font-semibold text-accent">{ROLE_INFO[user.role].label}</p>
              <p className="mt-1 text-sm text-muted">{ROLE_INFO[user.role].description}</p>
            </div>
          </section>
          <section className="rounded-card border border-line bg-surface p-6 shadow-card">
            <h2 className="text-lg">What you can do</h2>
            <ul className="mt-4 space-y-2.5">
              {ROLE_PERMISSIONS[user.role].map((p) => (
                <li key={p} className="flex items-center gap-3 text-sm">
                  <span className="grid size-5 place-items-center rounded-full bg-ok/15 text-[11px] text-ok">✓</span>
                  {PERMISSION_LABEL[p] ?? p}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <AccountForm />
      </div>
    </StaffShell>
  );
}

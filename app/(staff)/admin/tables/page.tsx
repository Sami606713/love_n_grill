import type { Metadata } from "next";
import { and, asc, eq, inArray } from "drizzle-orm";
import { Suspense } from "react";
import Link from "next/link";
import { StaffShell } from "@/components/staff/staff-shell";
import { TablesManager } from "@/components/staff/tables-manager";
import { requirePermission } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { siteUrl, tableUrl } from "@/lib/tables";

export const metadata: Metadata = { title: "Tables & QR · Staff", robots: { index: false } };

export default function TablesPage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading…</div>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requirePermission("tables.manage", "/admin/tables");
  const [tables, sessions, settingsRows, base] = await Promise.all([
    db.select().from(schema.diningTables).orderBy(asc(schema.diningTables.number)),
    db.select().from(schema.diningSessions).where(eq(schema.diningSessions.status, "open")),
    db
      .select({ ssid: schema.settings.wifiSsid, password: schema.settings.wifiPassword, security: schema.settings.wifiSecurity })
      .from(schema.settings)
      .limit(1),
    siteUrl(),
  ]);
  const guests = sessions.length
    ? await db
        .select({ sessionId: schema.sessionGuests.sessionId })
        .from(schema.sessionGuests)
        .where(inArray(schema.sessionGuests.sessionId, sessions.map((s) => s.id)))
    : [];
  const unpaid = sessions.length
    ? await db
        .select({ sessionId: schema.orders.sessionId, total: schema.orders.total })
        .from(schema.orders)
        .where(and(inArray(schema.orders.sessionId, sessions.map((s) => s.id)), inArray(schema.orders.status, ["placed", "accepted", "preparing", "ready", "served"])))
    : [];

  const rows = tables.map((t) => {
    const s = sessions.find((x) => x.tableId === t.id);
    return {
      id: t.id,
      number: t.number,
      area: t.area ?? "",
      seats: t.seats,
      pin: t.pin ?? "",
      isActive: t.isActive,
      url: tableUrl(base, t.qrCode),
      visit: s
        ? {
            openedAt: s.openedAt.toISOString(),
            guests: guests.filter((g) => g.sessionId === s.id).length,
            total: unpaid.filter((o) => o.sessionId === s.id).reduce((n, o) => n + o.total, 0),
          }
        : null,
    };
  });
  const wifi = settingsRows[0] ?? { ssid: null, password: null, security: "WPA" };

  return (
    <StaffShell
      user={user}
      active="tables"
      title="Tables & QR"
      subtitle="One QR per table for ordering and Wi-Fi, plus a 4-digit table code"
      actions={
        <Link href="/admin/tables/print" target="_blank" className="flex h-10 items-center gap-2 rounded-btn bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110">
          Print all stands
        </Link>
      }
    >
      <TablesManager tables={rows} wifi={{ ssid: wifi.ssid ?? "", password: wifi.password ?? "", security: wifi.security }} base={base} />
    </StaffShell>
  );
}

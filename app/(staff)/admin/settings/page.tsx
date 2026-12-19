import type { Metadata } from "next";
import { asc, count, eq } from "drizzle-orm";
import { Suspense } from "react";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { StaffShell } from "@/components/staff/staff-shell";
import { requirePermission } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { getSettings } from "@/lib/menu";

export const metadata: Metadata = { title: "Settings · Love n' Grill", robots: { index: false } };

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading settings…</div>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requirePermission("settings.manage", "/admin/settings");
  const [s, zones] = await Promise.all([
    getSettings(),
    db
      .select({
        id: schema.deliveryZones.id,
        name: schema.deliveryZones.name,
        fee: schema.deliveryZones.fee,
        minOrder: schema.deliveryZones.minOrder,
        isActive: schema.deliveryZones.isActive,
        orders: count(schema.orders.id),
      })
      .from(schema.deliveryZones)
      .leftJoin(schema.orders, eq(schema.orders.deliveryZoneId, schema.deliveryZones.id))
      .groupBy(schema.deliveryZones.id)
      .orderBy(asc(schema.deliveryZones.id)),
  ]);

  return (
    <StaffShell user={user} active="settings" title="Settings" subtitle="Opening hours, online orders, delivery areas, tax and contact details">
      <SettingsPanel
        ordering={{ acceptingOrders: s.acceptingOrders, pausedUntil: s.pausedUntil, openingHours: s.openingHours }}
        info={{
          name: s.name,
          tagline: s.tagline,
          phone: s.phone,
          whatsapp: s.whatsapp,
          email: s.email,
          address: s.address,
          latitude: s.latitude ?? "",
          longitude: s.longitude ?? "",
          instagram: s.instagram ?? "",
          tiktok: s.tiktok ?? "",
          taxPercent: s.taxPercent,
        }}
        zones={zones}
      />
    </StaffShell>
  );
}

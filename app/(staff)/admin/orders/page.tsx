import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { OrdersTable } from "@/components/admin/orders-table";
import { RangePicker } from "@/components/charts/range-picker";
import { LiveRefresh } from "@/components/staff/live-refresh";
import { StaffShell } from "@/components/staff/staff-shell";
import { resolveRange } from "@/lib/analytics";
import { requirePermission } from "@/lib/auth";
import { listOrders } from "@/lib/orders-admin";
import { formatPKR } from "@/lib/pricing";

export const metadata: Metadata = { title: "Order history · Love n' Grill", robots: { index: false } };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading orders…</div>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/orders">["searchParams"] }) {
  const user = await requirePermission("orders.manage", "/admin/orders");
  const sp = await searchParams;
  await io();
  const range = resolveRange(one(sp.range), one(sp.from), one(sp.to));
  const orders = await listOrders(range);
  const counted = orders.filter((o) => o.status !== "rejected" && o.status !== "cancelled");
  const unpaid = counted.filter((o) => o.paymentStatus !== "paid");

  return (
    <StaffShell
      user={user}
      active="orders"
      title="Order history"
      subtitle={`${range.label} · ${orders.length} orders · ${formatPKR(counted.reduce((n, o) => n + o.total, 0))} · ${unpaid.length} unpaid`}
      actions={<LiveRefresh />}
    >
      <div className="space-y-4">
        <RangePicker current={range.key} from={range.fromDay} to={range.toDay} basePath="/admin/orders" />
        <OrdersTable orders={orders} openId={one(sp.order) ?? null} />
      </div>
    </StaffShell>
  );
}

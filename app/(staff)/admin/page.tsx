import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BrandSplit } from "@/components/charts/brand-split";
import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { RankedBars } from "@/components/charts/ranked-bars";
import { StatTile, pctChange } from "@/components/charts/stat-tile";
import { LiveRefresh } from "@/components/staff/live-refresh";
import { StaffShell } from "@/components/staff/staff-shell";
import {
  getByCategory,
  getByOrderType,
  getLiveNow,
  getRecentOrders,
  getRevenueSeries,
  getSummary,
  getTopItems,
  previousRange,
  resolveRange,
} from "@/lib/analytics";
import { io } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { formatPKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard · Love n' Grill", robots: { index: false } };

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading dashboard…</div>}>
      <Content />
    </Suspense>
  );
}

const card = "rounded-card border border-line bg-surface p-5 shadow-card";

const STATUS: Record<string, { label: string; tone: string }> = {
  placed: { label: "New", tone: "bg-accent/15 text-accent" },
  accepted: { label: "Accepted", tone: "bg-accent-2/15 text-accent-2" },
  preparing: { label: "Cooking", tone: "bg-accent-2/15 text-accent-2" },
  ready: { label: "Ready", tone: "bg-ok/15 text-ok" },
  out_for_delivery: { label: "On the way", tone: "bg-ok/15 text-ok" },
  served: { label: "Served", tone: "bg-fg/8 text-muted" },
  picked_up: { label: "Picked up", tone: "bg-fg/8 text-muted" },
  completed: { label: "Completed", tone: "bg-fg/8 text-muted" },
  rejected: { label: "Rejected", tone: "bg-danger/15 text-danger" },
  cancelled: { label: "Cancelled", tone: "bg-danger/15 text-danger" },
};

async function Content() {
  const user = await requirePermission("reports.view", "/admin");
  await io();
  const today = resolveRange("today");
  const yesterday = previousRange(today);

  const month = resolveRange("30d");
  const [sum, prev, series, trend, byType, cats, top, live, recent] = await Promise.all([
    getSummary(today),
    getSummary(yesterday),
    getRevenueSeries(today),
    getRevenueSeries(month),
    getByOrderType(today),
    getByCategory(today),
    getTopItems(today, 5),
    getLiveNow(),
    getRecentOrders(8),
  ]);

  const dateLabel = today.from.toLocaleDateString("en-PK", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Karachi" });
  const vs = { vs: "yesterday" };

  return (
    <StaffShell
      user={user}
      active="dashboard"
      title={`Good to see you, ${user.name.split(" ")[0]}`}
      subtitle={`Today · ${dateLabel}`}
      actions={
        <>
          <LiveRefresh />
          <Link href="/admin/reports" className="flex h-9 items-center rounded-btn border border-line px-3 text-sm font-medium hover:border-fg/40">
            Sales reports →
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatTile label="Revenue today" value={formatPKR(sum.revenue)} delta={{ change: pctChange(sum.revenue, prev.revenue), ...vs }} />
          <StatTile label="Orders" value={String(sum.orders)} delta={{ change: pctChange(sum.orders, prev.orders), ...vs }} />
          <StatTile label="Average order" value={formatPKR(sum.avgOrder)} delta={{ change: pctChange(sum.avgOrder, prev.avgOrder), ...vs }} />
          <StatTile
            label="Average prep time"
            value={sum.avgPrepMinutes == null ? "—" : `${sum.avgPrepMinutes} min`}
            goodWhen="down"
            delta={sum.avgPrepMinutes == null || prev.avgPrepMinutes == null ? undefined : { change: pctChange(sum.avgPrepMinutes, prev.avgPrepMinutes), ...vs }}
            hint={sum.lateOrders ? `${sum.lateOrders} late` : undefined}
          />
        </div>

        {/* Live now */}
        <section className={card}>
          <div className="flex items-center justify-between">
            <h2 className="text-base">Right now</h2>
            <Link href="/kitchen" className="text-sm text-muted hover:text-fg">Open kitchen →</Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Tables occupied", value: `${live.tablesOpen}/${live.tablesTotal}`, alert: false },
              { label: "Waiting to accept", value: live.waiting, alert: live.waiting > 0 },
              { label: "Cooking", value: live.cooking, alert: false },
              { label: "Ready to serve", value: live.ready, alert: false },
              { label: "Customer requests", value: live.requests, alert: live.requests > 0 },
              { label: "Items sold out", value: live.soldOut, alert: false },
            ].map((x) => (
              <div key={x.label} className={cn("rounded-btn border p-3", x.alert ? "border-accent/40 bg-accent/8" : "border-line bg-bg/40")}>
                <p className="text-2xl font-semibold tabular-nums">{x.value}</p>
                <p className="text-xs text-muted">{x.label}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <section className={card}>
            <h2 className="text-base">Revenue by hour</h2>
            <div className="mt-4">
              <ColumnChart points={series} caption={`Total ${formatPKR(sum.revenue)} from ${sum.orders} orders`} />
            </div>
          </section>
          <section className={card}>
            <h2 className="text-base">Grill vs Brew</h2>
            <p className="mb-5 text-sm text-muted">Which side of the restaurant earned what today</p>
            <BrandSplit parts={cats.brands} />
          </section>
        </div>

        <section className={card}>
          <div className="flex items-center justify-between">
            <h2 className="text-base">Revenue · last 30 days</h2>
            <Link href="/admin/reports?range=30d" className="text-sm text-muted hover:text-fg">Details →</Link>
          </div>
          <div className="mt-4">
            <LineChart
              points={trend}
              caption={`${formatPKR(trend.reduce((n, p) => n + p.revenue, 0))} from ${trend.reduce((n, p) => n + p.orders, 0)} orders`}
            />
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className={card}>
            <h2 className="text-base">How customers ordered</h2>
            <p className="mb-5 text-sm text-muted">Revenue by order type</p>
            <RankedBars rows={byType} />
          </section>
          <section className={card}>
            <h2 className="text-base">Top dishes today</h2>
            <p className="mb-5 text-sm text-muted">By revenue</p>
            <RankedBars rows={top.map((r) => ({ ...r, note: `${r.qty} sold in ${r.orders} order${r.orders === 1 ? "" : "s"}` }))} />
          </section>
          <section className={card}>
            <div className="flex items-center justify-between">
              <h2 className="text-base">Latest orders</h2>
            </div>
            {recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No orders yet</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {recent.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{o.who}</p>
                      <p className="text-xs text-muted">
                        {o.code} · {new Date(o.createdAt).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" })}
                      </p>
                    </div>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS[o.status]?.tone)}>{STATUS[o.status]?.label ?? o.status}</span>
                    <span className="w-20 text-right font-semibold tabular-nums">{formatPKR(o.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {sum.cancelled > 0 && (
          <p className="text-sm text-muted">
            {sum.cancelled} order{sum.cancelled === 1 ? " was" : "s were"} rejected or cancelled today and {sum.cancelled === 1 ? "is" : "are"} not counted in revenue.
          </p>
        )}
      </div>
    </StaffShell>
  );
}

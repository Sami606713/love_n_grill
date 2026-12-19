import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandSplit } from "@/components/charts/brand-split";
import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { RangePicker } from "@/components/charts/range-picker";
import { RankedBars } from "@/components/charts/ranked-bars";
import { StatTile, pctChange } from "@/components/charts/stat-tile";
import { StaffShell } from "@/components/staff/staff-shell";
import { getByCategory, getByOrderType, getByPayment, getRevenueSeries, getSummary, getTopItems, previousRange, resolveRange } from "@/lib/analytics";
import { io } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { formatPKR } from "@/lib/pricing";

export const metadata: Metadata = { title: "Sales reports · Love n' Grill", robots: { index: false } };

export default function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading reports…</div>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

const card = "rounded-card border border-line bg-surface p-5 shadow-card";
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Content({ searchParams }: { searchParams: PageProps<"/admin/reports">["searchParams"] }) {
  const user = await requirePermission("reports.view", "/admin/reports");
  const sp = await searchParams;
  await io();
  const range = resolveRange(one(sp.range), one(sp.from), one(sp.to));
  const prevRange = previousRange(range);
  const vsLabel = range.key === "today" ? "yesterday" : range.key === "yesterday" ? "the day before" : "previous period";

  const [sum, prev, series, hours, byType, byPay, cats, top] = await Promise.all([
    getSummary(range),
    getSummary(prevRange),
    getRevenueSeries(range),
    // Same range, grouped by hour of the day across all its days.
    getRevenueSeries({ ...range, bucket: "hour" }),
    getByOrderType(range),
    getByPayment(range),
    getByCategory(range),
    getTopItems(range, 10),
  ]);

  const days = Math.max(1, Math.round((range.to.getTime() - range.from.getTime()) / 86_400_000));
  const exportHref = `/admin/reports/export?range=${range.key}&from=${range.fromDay}&to=${range.toDay}`;
  const vs = { vs: vsLabel };

  return (
    <StaffShell
      user={user}
      active="reports"
      title="Sales reports"
      subtitle={`${range.label} · ${range.fromDay === range.toDay ? range.fromDay : `${range.fromDay} to ${range.toDay}`} · Pakistan time`}
      actions={
        <a href={exportHref} className="flex h-9 items-center gap-2 rounded-btn border border-line px-3 text-sm font-medium hover:border-fg/40">
          ⬇ Export CSV
        </a>
      }
    >
      <div className="space-y-6">
        <RangePicker current={range.key} from={range.fromDay} to={range.toDay} />

        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatTile label="Revenue" value={formatPKR(sum.revenue)} delta={{ change: pctChange(sum.revenue, prev.revenue), ...vs }} />
          <StatTile label="Orders" value={String(sum.orders)} delta={{ change: pctChange(sum.orders, prev.orders), ...vs }} hint={sum.cancelled ? `${sum.cancelled} rejected/cancelled` : undefined} />
          <StatTile label="Average order" value={formatPKR(sum.avgOrder)} delta={{ change: pctChange(sum.avgOrder, prev.avgOrder), ...vs }} />
          <StatTile label="Items sold" value={String(sum.itemsSold)} delta={{ change: pctChange(sum.itemsSold, prev.itemsSold), ...vs }} />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <section className={card}>
            <h2 className="text-base">{range.bucket === "hour" ? "Revenue by hour" : "Revenue by day"}</h2>
            <div className="mt-4">
              {range.bucket === "hour" ? (
                <ColumnChart points={series} caption={`Total ${formatPKR(sum.revenue)} · busiest ${busiest(series)}`} height={240} />
              ) : (
                <LineChart points={series} caption={`Total ${formatPKR(sum.revenue)} · best day ${busiest(series)}`} height={240} />
              )}
            </div>
          </section>
          <section className={card}>
            <h2 className="text-base">Grill vs Brew</h2>
            <p className="mb-5 text-sm text-muted">Item revenue by brand</p>
            <BrandSplit parts={cats.brands} />
            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-5 text-sm">
              <div>
                <p className="text-muted">Avg prep time</p>
                <p className="mt-1 text-xl font-semibold">{sum.avgPrepMinutes == null ? "—" : `${sum.avgPrepMinutes} min`}</p>
              </div>
              <div>
                <p className="text-muted">Late orders</p>
                <p className="mt-1 text-xl font-semibold">{sum.lateOrders}</p>
              </div>
            </div>
          </section>
        </div>

        {range.bucket === "day" && (
          <section className={card}>
            <h2 className="text-base">Busiest hours</h2>
            <p className="text-sm text-muted">Average orders in each hour of the day. Plan staff and prep around the tall bars.</p>
            <div className="mt-4">
              <ColumnChart points={hours} metric="orders" perDay={days} caption={`Peak: ${busiestHours(hours)}`} height={200} />
            </div>
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className={card}>
            <h2 className="text-base">Order type</h2>
            <p className="mb-5 text-sm text-muted">Dine-in from table QR, takeaway and delivery</p>
            <RankedBars rows={byType} />
          </section>
          <section className={card}>
            <h2 className="text-base">Payment method</h2>
            <p className="mb-5 text-sm text-muted">How customers paid (or will pay)</p>
            <RankedBars rows={byPay} />
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className={card}>
            <h2 className="text-base">Top 10 dishes</h2>
            <p className="mb-5 text-sm text-muted">By revenue, hover for quantity</p>
            <RankedBars rows={top.map((r) => ({ ...r, note: `${r.qty} sold in ${r.orders} order${r.orders === 1 ? "" : "s"}` }))} />
          </section>
          <section className={card}>
            <h2 className="text-base">Categories</h2>
            <p className="mb-5 text-sm text-muted">Item revenue per menu category</p>
            <RankedBars rows={cats.categories.slice(0, 10).map((r) => ({ ...r, note: `${r.qty} items in ${r.orders} order${r.orders === 1 ? "" : "s"}` }))} />
          </section>
        </div>

        <section className={card}>
          <h2 className="text-base">All categories</h2>
          {cats.categories.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No sales in this period</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2 pr-4 font-medium">Category</th>
                    <th className="py-2 pr-4 text-right font-medium">Items sold</th>
                    <th className="py-2 pr-4 text-right font-medium">Orders</th>
                    <th className="py-2 text-right font-medium">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line tabular-nums">
                  {cats.categories.map((c) => (
                    <tr key={c.key}>
                      <td className="py-2 pr-4">{c.label}</td>
                      <td className="py-2 pr-4 text-right">{c.qty}</td>
                      <td className="py-2 pr-4 text-right">{c.orders}</td>
                      <td className="py-2 text-right font-semibold">{formatPKR(c.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-xs text-muted">
          Revenue counts orders that weren&apos;t rejected or cancelled, including delivery fees and tax. Category and brand figures use item prices only.
        </p>
      </div>
    </StaffShell>
  );
}

function busiestHours(points: { label: string; orders: number }[]) {
  const top = [...points].sort((a, b) => b.orders - a.orders).slice(0, 3).filter((p) => p.orders > 0);
  return top.length ? top.map((p) => p.label).join(", ") : "—";
}

function busiest(points: { label: string; revenue: number }[]) {
  const top = points.reduce((a, b) => (b.revenue > a.revenue ? b : a), points[0]);
  return top && top.revenue > 0 ? top.label : "—";
}

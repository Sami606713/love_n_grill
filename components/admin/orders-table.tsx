"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { cancelOrder, loadOrderDetail, markPaid } from "@/app/actions/orders-admin";
import { columnHelperFor, DataTable, type Columns } from "@/components/admin/data-table";
import { Sheet } from "@/components/admin/sheet";
import type { OrderDetail, OrderRow } from "@/lib/orders-admin";
import { formatPKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const helper = columnHelperFor<OrderRow>();
const select = "h-10 rounded-btn border border-line bg-surface px-3 text-sm text-fg focus:border-accent focus:outline-none";
const TZ = "Asia/Karachi";

export const STATUS: Record<string, { label: string; tone: string }> = {
  placed: { label: "New", tone: "bg-accent/15 text-accent" },
  accepted: { label: "Accepted", tone: "bg-accent-2/15 text-accent-2" },
  preparing: { label: "Cooking", tone: "bg-accent-2/15 text-accent-2" },
  ready: { label: "Ready", tone: "bg-ok/15 text-ok" },
  out_for_delivery: { label: "On the way", tone: "bg-ok/15 text-ok" },
  served: { label: "Served", tone: "bg-fg/8 text-fg/80" },
  picked_up: { label: "Picked up", tone: "bg-fg/8 text-fg/80" },
  completed: { label: "Completed", tone: "bg-fg/8 text-fg/80" },
  rejected: { label: "Rejected", tone: "bg-danger/15 text-danger" },
  cancelled: { label: "Cancelled", tone: "bg-danger/15 text-danger" },
};
const TYPE: Record<string, string> = { dine_in: "🍽 Dine-in", takeaway: "🛍 Takeaway", delivery: "🛵 Delivery" };
const PAY: Record<string, string> = { cash: "Cash", card: "Card", jazzcash: "JazzCash", easypaisa: "Easypaisa" };

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", timeZone: TZ });
const date = (iso: string) => new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", timeZone: TZ });

export function OrdersTable({ orders, openId }: { orders: OrderRow[]; openId: string | null }) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [payment, setPayment] = useState("all");
  const [selected, setSelected] = useState<string | null>(openId);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^lg-?/, "");
    return orders.filter((o) => {
      if (type !== "all" && o.type !== type) return false;
      if (status === "active" && ["served", "picked_up", "completed", "rejected", "cancelled"].includes(o.status)) return false;
      if (status === "done" && !["served", "picked_up", "completed"].includes(o.status)) return false;
      if (status === "cancelled" && !["rejected", "cancelled"].includes(o.status)) return false;
      if (payment === "unpaid" && (o.paymentStatus === "paid" || ["rejected", "cancelled"].includes(o.status))) return false;
      if (payment === "paid" && o.paymentStatus !== "paid") return false;
      if (!q) return true;
      return `${o.code.toLowerCase().replace("lg-", "")} ${o.who.toLowerCase()} ${o.phone ?? ""}`.includes(q);
    });
  }, [orders, search, type, status, payment]);

  const columns: Columns<OrderRow> = useMemo(
    () => [
      helper.accessor("code", { header: "Order", cell: (i) => <span className="font-semibold">{i.getValue()}</span> }),
      helper.accessor("createdAt", {
        header: "Placed",
        cell: (i) => (
          <span className="text-muted">
            {date(i.getValue())} · {time(i.getValue())}
          </span>
        ),
      }),
      helper.accessor("who", {
        header: "Customer",
        cell: (i) => (
          <span>
            {i.getValue()}
            {i.row.original.phone && <span className="block text-xs text-muted">{i.row.original.phone}</span>}
          </span>
        ),
      }),
      helper.accessor("type", { header: "Type", cell: (i) => <span className="text-muted">{TYPE[i.getValue()]}</span> }),
      helper.accessor("status", { header: "Status", cell: (i) => <Badge tone={STATUS[i.getValue()]?.tone}>{STATUS[i.getValue()]?.label ?? i.getValue()}</Badge> }),
      helper.accessor("paymentStatus", {
        header: "Payment",
        cell: (i) => {
          const o = i.row.original;
          if (o.status === "rejected" || o.status === "cancelled") return <span className="text-xs text-muted">{o.paymentStatus === "paid" ? "Refund due" : "—"}</span>;
          return o.paymentStatus === "paid" ? (
            <Badge tone="bg-ok/15 text-ok">Paid · {PAY[o.paymentMethod]}</Badge>
          ) : (
            <Badge tone="bg-accent-2/15 text-accent-2">Unpaid · {PAY[o.paymentMethod]}</Badge>
          );
        },
      }),
      helper.accessor("total", { header: "Total", cell: (i) => <span className="font-semibold tabular-nums">{formatPKR(i.getValue())}</span> }),
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-64">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search LG-1042, name or phone…" className={cn(select, "w-full")} aria-label="Search orders" />
        </span>
        <select value={type} onChange={(e) => setType(e.target.value)} className={select} aria-label="Order type">
          <option value="all">All types</option>
          <option value="dine_in">Dine-in</option>
          <option value="takeaway">Takeaway</option>
          <option value="delivery">Delivery</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={select} aria-label="Status">
          <option value="all">All statuses</option>
          <option value="active">In progress</option>
          <option value="done">Completed</option>
          <option value="cancelled">Rejected / cancelled</option>
        </select>
        <select value={payment} onChange={(e) => setPayment(e.target.value)} className={select} aria-label="Payment">
          <option value="all">All payments</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </select>
        <span className="ml-auto text-sm text-muted">{rows.length} shown</span>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        pageSize={20}
        onRowClick={(o) => setSelected(o.id)}
        rowClassName={(o) => (o.status === "rejected" || o.status === "cancelled" ? "opacity-60" : undefined)}
        empty="No orders in this period"
      />

      {selected && <OrderPanel key={selected} id={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Badge({ tone, children }: { tone?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", tone ?? "bg-fg/8")}>{children}</span>;
}

function OrderPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const [order, setOrder] = useState<OrderDetail | null | undefined>(undefined);
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<"idle" | "pay" | "cancel">("idle");
  const [method, setMethod] = useState<"cash" | "card" | "jazzcash" | "easypaisa">("cash");
  const [ref, setRef] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    let alive = true;
    loadOrderDetail(id).then((d) => {
      if (!alive) return;
      setOrder(d);
      if (d) setMethod(d.paymentMethod as typeof method);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const reload = async () => setOrder(await loadOrderDetail(id));
  const closed = order && (order.status === "rejected" || order.status === "cancelled");

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={order ? `Order ${order.code}` : "Order"}
      description={order ? `${order.who} · ${TYPE[order.type]} · ${date(order.createdAt)} ${time(order.createdAt)}` : undefined}
      width="max-w-xl"
      footer={
        order && (
          <>
            <a href={`/admin/orders/${order.id}/receipt`} target="_blank" className="mr-auto h-10 rounded-btn border border-line px-4 py-2.5 text-sm hover:border-fg/40">
              🖨 Receipt
            </a>
            {!closed && order.paymentStatus !== "paid" && (
              <button onClick={() => setMode("pay")} className="h-10 rounded-btn bg-ok px-4 text-sm font-semibold text-on-accent">
                Mark paid
              </button>
            )}
            {!closed && (
              <button onClick={() => setMode("cancel")} className="h-10 rounded-btn border border-line px-4 text-sm text-muted hover:border-danger/60 hover:text-danger">
                Cancel order
              </button>
            )}
          </>
        )
      }
    >
      {order === undefined && <p className="text-muted">Loading…</p>}
      {order === null && <p className="text-danger">Order not found.</p>}
      {order && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <Badge tone={STATUS[order.status]?.tone}>{STATUS[order.status]?.label}</Badge>
            {closed ? (
              order.paymentStatus === "paid" && <Badge tone="bg-danger/15 text-danger">Paid · refund due</Badge>
            ) : order.paymentStatus === "paid" ? (
              <Badge tone="bg-ok/15 text-ok">Paid · {PAY[order.paymentMethod]}</Badge>
            ) : (
              <Badge tone="bg-accent-2/15 text-accent-2">Unpaid · {PAY[order.paymentMethod]}</Badge>
            )}
          </div>

          {mode === "pay" && (
            <div className="rounded-card border border-ok/40 bg-ok/5 p-4">
              <p className="font-semibold">Mark {formatPKR(order.total)} as paid</p>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {(["cash", "card", "jazzcash", "easypaisa"] as const).map((m) => (
                  <button key={m} onClick={() => setMethod(m)} className={cn("h-10 rounded-btn border text-sm", method === m ? "border-ok bg-ok/15 font-semibold" : "border-line")}>
                    {PAY[m]}
                  </button>
                ))}
              </div>
              {method !== "cash" && (
                <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Transaction ID (optional)" className="mt-3 h-10 w-full rounded-btn border border-line bg-bg px-3 text-sm" />
              )}
              <div className="mt-3 flex gap-2">
                <button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await markPaid(order.id, method, ref);
                      if (r.error) return void toast.error(r.error);
                      toast.success(`${order.code} marked paid (${PAY[method]})`);
                      setMode("idle");
                      await reload();
                    })
                  }
                  className="h-10 flex-1 rounded-btn bg-ok text-sm font-semibold text-on-accent disabled:opacity-50"
                >
                  Confirm payment
                </button>
                <button onClick={() => setMode("idle")} className="h-10 rounded-btn border border-line px-4 text-sm">
                  Back
                </button>
              </div>
            </div>
          )}

          {mode === "cancel" && (
            <div className="rounded-card border border-danger/40 bg-danger/5 p-4">
              <p className="font-semibold">Cancel {order.code}?</p>
              <p className="mt-1 text-sm text-muted">The order stays in history with your reason. It won&apos;t count in revenue.</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {["Customer cancelled", "Wrong order", "Item finished", "Duplicate order", "No-show"].map((r) => (
                  <button key={r} onClick={() => setReason(r)} className={cn("rounded-full border px-3 py-1 text-xs", reason === r ? "border-danger text-danger" : "border-line text-muted")}>
                    {r}
                  </button>
                ))}
              </div>
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" className="mt-3 h-10 w-full rounded-btn border border-line bg-bg px-3 text-sm" />
              <div className="mt-3 flex gap-2">
                <button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await cancelOrder(order.id, reason);
                      if (r.error) return void toast.error(r.error);
                      toast.success(`${order.code} cancelled`);
                      setMode("idle");
                      await reload();
                    })
                  }
                  className="h-10 flex-1 rounded-btn bg-danger text-sm font-semibold text-white disabled:opacity-50"
                >
                  Cancel order
                </button>
                <button onClick={() => setMode("idle")} className="h-10 rounded-btn border border-line px-4 text-sm">
                  Keep it
                </button>
              </div>
            </div>
          )}

          {(order.phone || order.address || order.notes) && (
            <div className="space-y-1 rounded-card border border-line p-4 text-sm">
              {order.phone && (
                <p>
                  📞 <a href={`tel:${order.phone}`} className="hover:text-accent">{order.phone}</a>
                </p>
              )}
              {order.address && (
                <p>
                  📍 {order.address}
                  {order.zone && <span className="text-muted"> · {order.zone}</span>}
                </p>
              )}
              {order.notes && <p className="text-accent-2">📝 {order.notes}</p>}
            </div>
          )}

          <section>
            <h3 className="text-sm font-semibold text-muted">Items</h3>
            <ul className="mt-2 divide-y divide-line rounded-card border border-line">
              {order.lines.map((l) => (
                <li key={l.id} className="flex justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {l.quantity}× {l.name}
                    </p>
                    {l.details && <p className="text-xs text-muted">{l.details}</p>}
                    {l.note && <p className="text-xs text-danger">⚠ {l.note}</p>}
                  </div>
                  <span className="shrink-0 tabular-nums">{formatPKR(l.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 text-sm tabular-nums">
              <Row k="Subtotal" v={formatPKR(order.subtotal)} />
              {order.deliveryFee > 0 && <Row k="Delivery" v={formatPKR(order.deliveryFee)} />}
              {order.tax > 0 && <Row k="Tax" v={formatPKR(order.tax)} />}
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatPKR(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-muted">Timeline</h3>
            <ol className="mt-3 space-y-3 border-l border-line pl-4">
              {order.timeline.map((e, i) => (
                <li key={i} className="relative text-sm">
                  <span className={cn("absolute -left-[21px] top-1.5 size-2.5 rounded-full", e.status === "cancelled" || e.status === "rejected" ? "bg-danger" : e.note?.startsWith("Paid") ? "bg-ok" : "bg-accent")} />
                  <p className="font-medium">
                    {e.note?.startsWith("Paid") ? "Payment received" : (STATUS[e.status]?.label ?? e.status)}
                    <span className="ml-2 text-xs font-normal text-muted">
                      {date(e.at)} · {time(e.at)}
                    </span>
                  </p>
                  <p className="text-xs text-muted">
                    by {e.actor.replace(/^(\w+):/, "$1 · ")}
                    {e.note && ` · ${e.note}`}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </Sheet>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between text-muted">
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
